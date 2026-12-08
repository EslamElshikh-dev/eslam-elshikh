import { useCallback, useEffect, useRef, useState } from 'react';
import { GoogleReadError } from './google-live';

export function useGoogleReading<T>(load: (signal: AbortSignal) => Promise<T>, onExpired: () => void) {
  const [result, setResult] = useState<{ data: T | null; loading: boolean; error: string }>({
    data: null, loading: true, error: '',
  });
  const inFlight = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    inFlight.current?.abort();
    const request = new AbortController();
    inFlight.current = request;
    setResult({ data: null, loading: true, error: '' });
    try {
      const data = await load(request.signal);
      if (!request.signal.aborted) setResult({ data, loading: false, error: '' });
    } catch (error) {
      if (request.signal.aborted) return;
      if (error instanceof GoogleReadError && error.expired) onExpired();
      setResult({ data: null, loading: false, error: error instanceof Error ? error.message : 'تعذّرت القراءة.' });
    }
  }, [load, onExpired]);
  useEffect(() => {
    void refresh();
    return () => inFlight.current?.abort();
  }, [refresh]);
  return { ...result, refresh };
}

export function useNextGooglePage<T>(
  first: { rows: T[]; nextPageToken?: string | null } | null,
  read: (token: string, signal: AbortSignal) => Promise<{ rows: T[]; nextPageToken?: string | null }>,
  onExpired: () => void,
) {
  const request = useRef<AbortController | null>(null);
  const [state, setState] = useState<{
    start: typeof first; extra: T[]; next: string | null; loading: boolean; error: string; seen: string[];
  }>({ start: null, extra: [], next: null, loading: false, error: '', seen: [] });
  const current = state.start === first ? state
    : { start: first, extra: [], next: first?.nextPageToken || null, loading: false, error: '', seen: [] };
  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
  }, [first]);
  async function more() {
    const token = current.next;
    if (!token || request.current) return;
    const nextRequest = new AbortController();
    request.current = nextRequest;
    setState({ ...current, loading: true, error: '' });
    try {
      const page = await read(token, nextRequest.signal);
      if (nextRequest.signal.aborted) return;
      const seen = [...current.seen, token];
      setState({
        ...current,
        loading: false,
        extra: [...current.extra, ...page.rows],
        next: page.nextPageToken && !seen.includes(page.nextPageToken) ? page.nextPageToken : null,
        seen,
      });
    } catch (error) {
      if (nextRequest.signal.aborted) return;
      if (error instanceof GoogleReadError && error.expired) onExpired();
      setState({ ...current, loading: false, error: error instanceof Error ? error.message : 'تعذّرت قراءة الصفحة.' });
    } finally {
      if (request.current === nextRequest) request.current = null;
    }
  }
  return { rows: [...first?.rows ?? [], ...current.extra], next: current.next, loading: current.loading, error: current.error, more };
}

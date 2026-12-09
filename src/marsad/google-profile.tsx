import { useCallback, useState } from 'react';
import { Activity, ArrowRight, ArrowUpLeft, ClipboardList, History, Search, ShieldCheck } from 'lucide-react';
import { BusinessLogo, GoogleConnectionAction, LiveState } from './google-directory';
import { directoryState, readGoogle, type GoogleProfile, type GoogleWorkspace } from './google-live';
import { useGoogleReading } from './google-readings';
import { GoogleKeywords, GooglePerformance } from './google-reports';
import { GoogleStatusFacts, VerificationAttempts, VerificationOptions, type VerificationStatus } from './google-verification';
import { formatDate, formatMoment, number, statuses, type SavedCase } from './model';

const tabs = [
  { id: 'overview', label: 'نظرة عامة', icon: ClipboardList },
  { id: 'verification', label: 'الحالة والتحقق', icon: ShieldCheck },
  { id: 'performance', label: 'الأداء اليومي', icon: Activity },
  { id: 'keywords', label: 'كلمات البحث', icon: Search },
  { id: 'cases', label: 'سجل المتابعة', icon: History },
] as const;

type ProfileDetailProps = {
  profile: GoogleProfile;
  google: GoogleWorkspace;
  cases: SavedCase[];
  onBack: () => void;
  onOpenCase: (id: string) => void;
  onAddCase: (profile: GoogleProfile) => void;
  onOperations: () => void;
};

function LinkedCaseList({ profile, cases, onOpenCase, onAddCase }: Pick<ProfileDetailProps, 'profile' | 'cases' | 'onOpenCase' | 'onAddCase'>) {
  return <section className="panel google-detail-panel">
    <div className="google-panel-heading"><h2>الحالات الموثّقة لهذا الملف</h2>
      <button type="button" className="btn secondary" onClick={() => onAddCase(profile)}>إضافة متابعة</button>
    </div>
    {cases.length === 0 && <p className="muted">لا توجد حالة محفوظة تطابق معرّف هذا الملف.</p>}
    {cases.map(record => <article key={record.id} className="google-linked-case">
      <div className="google-panel-heading"><div><h3>{record.name}</h3>
        <p>{record.googleStatus || statuses[record.status]} · تاريخ التوثيق {formatDate(record.provenance?.observedAt || record.lastVerified, true)}</p>
      </div><span className={`badge ${record.status}`}><i />{statuses[record.status]}</span></div>
      {record.nextStep && <p>{record.nextStep}</p>}
      {record.events.length > 0 && <details>
        <summary>الوقائع المسجّلة ({number(record.events.length)})</summary>
        <ol className="google-event-list">{[...record.events].sort((a, b) => b.date.localeCompare(a.date)).map(event =>
          <li key={event.id}><strong>{event.title}</strong><time dateTime={event.date}>{formatDate(event.date, true)}</time></li>)}
        </ol>
      </details>}
      <button className="text-link" type="button" onClick={() => onOpenCase(record.id)}>فتح السجل والأدلة<ArrowUpLeft size={15} /></button>
    </article>)}
  </section>;
}

export function GoogleProfileDetail({ profile, google, cases, onBack, onOpenCase, onAddCase, onOperations }: ProfileDetailProps) {
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('overview');
  const load = useCallback((signal: AbortSignal) => readGoogle<VerificationStatus>('status', { location: profile.name }, signal), [profile.name]);
  const status = useGoogleReading(load, google.refresh);
  const facts = <GoogleStatusFacts status={status.data} error={status.error} loading={status.loading} refresh={() => void status.refresh()} />;
  return <div className="google-profile-detail">
    <button className="text-link google-back" type="button" onClick={onBack}><ArrowRight size={16} />كل الملفات</button>
    <section className="workspace-hero google-profile-hero">
      <BusinessLogo profile={profile} large />
      <div><h1 dir="auto">{profile.title}</h1>
        <p>{[profile.category?.label, profile.locality].filter(Boolean).join(' · ') || 'ملف تجاري على Google'}</p>
        <div className="google-file-tags"><LiveState state={status.data?.voice.data?.managementState || directoryState(profile)} />
          {profile.phone && <bdi className="muted">{profile.phone}</bdi>}
          {profile.statusReadAt && <span className="muted">قراءة الدليل {formatMoment(profile.statusReadAt)}</span>}
        </div>
      </div>
    </section>
    <nav className="google-profile-tabs" aria-label="أقسام الملف">
      {tabs.map(item => <button type="button" key={item.id} aria-pressed={item.id === tab} onClick={() => setTab(item.id)}>
        <item.icon size={17} />{item.label}{item.id === 'cases' && cases.length > 0 && <span>{number(cases.length)}</span>}
      </button>)}
    </nav>
    <div className="operations-profile-shortcut"><span>التقييمات، مسودات الردود، وتعديلات Google لهذا النشاط</span><button type="button" className="btn secondary" onClick={onOperations}>فتح مركز العمليات<ArrowUpLeft size={15} /></button></div>
    {tab === 'overview' && <>{facts}<GooglePerformance key="compact" location={profile.name} onExpired={google.refresh} compact /></>}
    {tab === 'verification' && <>{facts}<div className="google-verification-grid">
      <VerificationAttempts profile={profile} status={status.data} onExpired={google.refresh} />
      {google.session?.connected ? <VerificationOptions profile={profile} session={google.session} onExpired={google.refresh} />
        : <section className="panel google-detail-panel"><p>اربط حساب Google لقراءة طرق التحقق.</p><GoogleConnectionAction google={google} /></section>}
    </div></>}
    {tab === 'performance' && <GooglePerformance key="full" location={profile.name} onExpired={google.refresh} />}
    {tab === 'keywords' && google.session && <GoogleKeywords location={profile.name} session={google.session} onExpired={google.refresh} />}
    {tab === 'cases' && <LinkedCaseList profile={profile} cases={cases} onOpenCase={onOpenCase} onAddCase={onAddCase} />}
  </div>;
}

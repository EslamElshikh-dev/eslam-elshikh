const closed = new Set(['archived', 'restored', 'verified']);
const urgency = { urgent: 0, high: 1, medium: 2, low: 3 };

export function interventionCases(records, today) {
  return records
    .filter(record => !closed.has(record.status))
    .map(record => ({
      record,
      due: /^\d{4}-\d{2}-\d{2}$/.test(record.nextFollowup || '') && record.nextFollowup <= today,
    }))
    .filter(({ record, due }) => due || record.status !== 'review')
    .sort((left, right) => Number(right.due) - Number(left.due) ||
      (urgency[left.record.priority] ?? 4) - (urgency[right.record.priority] ?? 4) ||
      (left.record.nextFollowup || '9999').localeCompare(right.record.nextFollowup || '9999'));
}

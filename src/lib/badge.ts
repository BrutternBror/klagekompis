import type { DeadlineState } from './format';

export function badgeClass(state: DeadlineState): string {
  return state === 'soon'
    ? 'badge badge--soon'
    : state === 'expired'
      ? 'badge badge--expired'
      : 'badge';
}

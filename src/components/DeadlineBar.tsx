import type { DeadlineState } from '../lib/format';

export function DeadlineBar({
  percent,
  state,
  large = false,
}: {
  percent: number;
  state: DeadlineState;
  large?: boolean;
}) {
  const fill =
    state === 'soon' ? ' bar__fill--soon' : state === 'expired' ? ' bar__fill--expired' : '';
  return (
    <div className={`bar${large ? ' bar--lg' : ''}`} aria-hidden="true">
      <div className={`bar__fill${fill}`} style={{ width: `${percent}%` }} />
    </div>
  );
}

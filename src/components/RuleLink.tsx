import { getRule } from '../rules/library';
import type { RuleId } from '../rules/types';

/** Link to the rule's paragraph on lovdata.no. */
export function RuleLink({ id }: { id: RuleId }) {
  const rule = getRule(id);
  return (
    <a href={rule.lovdataUrl} target="_blank" rel="noopener noreferrer" className="small">
      Les {rule.paragraph} på lovdata.no
    </a>
  );
}

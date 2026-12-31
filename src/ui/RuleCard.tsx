import { russian } from '../core/lang'
import { ruleText, type Rule } from '../course/rules'

export function RuleCard({ rule, short }: { rule: Rule; short?: boolean }) {
  return (
    <section className="rule">
      <h2>{rule.title}</h2>
      <p>{ruleText(rule)}</p>
      {!short && rule.examples.map(([parts, ru]) => (
        <p key={parts} className="example"><b>{russian(parts)}</b><br />{ru}</p>
      ))}
    </section>
  )
}

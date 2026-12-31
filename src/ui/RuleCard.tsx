import { russian } from '../core/lang'
import { Parts } from './Phrase'
import { ruleText, type Rule } from '../course/rules'

export function RuleCard({ rule, short, untitled }: { rule: Rule; short?: boolean; untitled?: boolean }) {
  return (
    <section className="rule">
      {!untitled && <h2>{rule.title}</h2>}
      <p>{ruleText(rule)}</p>
      {!short && rule.examples.map(([parts, ru]) => (
        <div key={parts} className="example"><p><b>{russian(parts)}</b><br />{ru}</p><Parts parts={parts} /></div>
      ))}
    </section>
  )
}

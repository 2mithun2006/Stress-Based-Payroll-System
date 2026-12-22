import s from './Rules.module.css'

const RULES = [
  {
    title: 'The allowance has a ceiling',
    text: 'You set the most it can add. Past that point more hours bring more overtime pay, but no more stress allowance, so nobody gains by burning out.',
  },
  {
    title: 'A high score starts a plan',
    text: 'Pay makes up for the load. It doesn’t lift it. Anyone over the threshold shows up as needing a relief plan until one is in place.',
  },
  {
    title: 'It never asks for health data',
    text: 'The score uses hours, shifts, workload and what people choose to say in a check-in. No heart rates, no sleep tracking, no reading of messages.',
  },
  {
    title: 'People see what you see',
    text: 'Each payslip prints the score, what it was made of and the rate it earned, so anyone can check their own with a calculator.',
  },
]

export function Rules() {
  return (
    <section className={s.section} aria-labelledby="rules-title">
      <h2 id="rules-title">Four rules it keeps</h2>
      <dl>
        {RULES.map((rule) => (
          <div key={rule.title}>
            <dt>{rule.title}</dt>
            <dd>{rule.text}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

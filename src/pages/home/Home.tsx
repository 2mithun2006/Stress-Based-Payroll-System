import { ButtonLink } from '../../components/Button'
import { FieldToggle } from '../../components/FieldToggle'
import { Wordmark } from '../../components/Wordmark'
import { Calculator } from './Calculator'
import { Hero } from './Hero'
import s from './Home.module.css'
import { MonthStory } from './MonthStory'
import { Rules } from './Rules'

const SOURCE = 'https://github.com/2mithun2006/Stress-Based-Payroll-System'

export function Home() {
  return (
    <>
      <header className={s.header}>
        <Wordmark />
        <nav aria-label="Main">
          <FieldToggle />
          <ButtonLink kind="outline" small to="/app">
            Open the dashboard
          </ButtonLink>
        </nav>
      </header>
      <main>
        <Hero />
        <Calculator />
        <MonthStory />
        <Rules />
        <section className={s.close}>
          <h2>Run a month of payroll</h2>
          <p>
            The dashboard opens with a made-up team of 18, so you can try everything. There is nothing
            to install and no account to make. What you change stays in this browser.
          </p>
          <ButtonLink kind="primary" to="/app">
            Open the dashboard
          </ButtonLink>
        </section>
      </main>
      <footer className={s.footer}>
        <span>Stress-Based Payroll System</span>
        <a href={SOURCE}>Source on GitHub</a>
      </footer>
    </>
  )
}

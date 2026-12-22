import { BAND_LABEL, bandOf, type Band as BandName } from '../engine/score'
import s from './Band.module.css'

/** The band a score falls in: a coloured dot with its name in words. */
export function Band({ score, threshold }: { score: number; threshold: number }) {
  return <BandTag band={bandOf(score, threshold)} />
}

export function BandTag({ band }: { band: BandName }) {
  return (
    <span className={s.band}>
      <i style={{ background: `var(--${band})` }} />
      {BAND_LABEL[band]}
    </span>
  )
}

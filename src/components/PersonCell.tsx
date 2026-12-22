import { Link } from 'react-router'
import type { ScorePart } from '../engine/types'
import { LoadDisc, SameDisc } from './LoadDisc'
import s from './PersonCell.module.css'

/** A person's disc and name, linking to their page. */
export function PersonCell({
  id,
  name,
  role,
  parts,
  size = 40,
}: {
  id: string
  name: string
  role?: string
  parts: ScorePart[]
  size?: number
}) {
  return (
    <div className={s.person}>
      <SameDisc of={id}>
        <LoadDisc parts={parts} size={size} />
      </SameDisc>
      <div>
        <Link to={`/app/people/${id}`}>{name}</Link>
        {role && <small>{role}</small>}
      </div>
    </div>
  )
}

import { Link } from 'react-router-dom'
import type { Profissional } from '../types'
import { especialidadesLista, iniciais } from '../utils/format'

export default function ProfessionalCard({ profissional }: { profissional: Profissional }) {
  const tags = especialidadesLista(profissional.especialidades)
  return (
    <article className="card reveal">
      {profissional.fotoUrl ? (
        <img className="pro-photo" src={profissional.fotoUrl} alt={`Foto de ${profissional.nome}`} loading="lazy"
          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }} />
      ) : (
        <div className="pro-avatar" aria-label={profissional.nome}>{iniciais(profissional.nome)}</div>
      )}
      <h3 style={{ marginTop: '1rem' }}>{profissional.nome}</h3>
      {tags.length > 0 && (
        <div style={{ marginBottom: '0.6rem' }}>{tags.map((t) => <span key={t} className="tag">{t}</span>)}</div>
      )}
      {profissional.descricao && <p style={{ color: 'var(--muted)', fontSize: '0.93rem' }}>{profissional.descricao}</p>}
      <Link className="btn btn-outline btn-sm" to={`/agendar?profissional=${profissional.id}`}>Agendar com {profissional.nome.split(' ')[0]}</Link>
    </article>
  )
}

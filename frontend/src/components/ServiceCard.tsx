import { Clock, Scissors } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Servico } from '../types'
import { formatBRL } from '../utils/format'

export default function ServiceCard({ servico }: { servico: Servico }) {
  return (
    <article className="card reveal">
      <div className="icon-circle"><Scissors size={24} /></div>
      <h3>{servico.nome}</h3>
      {servico.descricao && <p style={{ color: 'var(--muted)' }}>{servico.descricao}</p>}
      <div className="meta" style={{ margin: '0.8rem 0 1.2rem' }}>
        <span className="price">{formatBRL(servico.preco)}</span>
        <span><Clock size={15} /> {servico.duracaoMin} min</span>
      </div>
      <Link className="btn btn-gold btn-sm" to={`/agendar?servico=${servico.id}`}>Agendar</Link>
    </article>
  )
}

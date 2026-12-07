import { Link } from 'react-router-dom'
export default function NotFound() {
  return (
    <div className="container" style={{ padding: '5rem 0', textAlign: 'center' }}>
      <h1>Página não encontrada</h1>
      <p style={{ color: 'var(--muted)' }}>A página que você procurou não existe ou foi movida.</p>
      <Link className="btn btn-gold" to="/">Voltar para o início</Link>
    </div>
  )
}

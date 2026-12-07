import { useEffect, useState } from 'react'
import { Instagram, MapPin, MessageCircle, Scissors } from 'lucide-react'
import { Link } from 'react-router-dom'
import { publicApi } from '../services/api'
import type { Configuracoes, HorarioExpediente } from '../types'
import { diaSemanaLabel, whatsappLink } from '../utils/format'

export default function Footer() {
  const [config, setConfig] = useState<Configuracoes | null>(null)
  const [horarios, setHorarios] = useState<HorarioExpediente[]>([])

  useEffect(() => {
    publicApi.configuracoes().then(setConfig).catch(() => null)
    publicApi.horarios().then(setHorarios).catch(() => setHorarios([]))
  }, [])

  const wa = whatsappLink(config?.whatsapp)
  const instagram = config?.instagram
    ? config.instagram.startsWith('http') ? config.instagram : `https://instagram.com/${config.instagram.replace('@', '')}`
    : null

  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <Link to="/" className="logo"><span className="logo-mark"><Scissors size={20} /></span><span>RD DuCorte<small>Barbearia · Piracicaba</small></span></Link>
          <p style={{ marginTop: '1rem' }}>Seu estilo. Sua identidade. Seu corte. Mais do que um corte, uma experiência.</p>
        </div>
        <div>
          <h4>Navegação</h4>
          <ul>
            <li><Link to="/">Início</Link></li>
            <li><Link to="/#servicos">Serviços</Link></li>
            <li><Link to="/#profissionais">Profissionais</Link></li>
            <li><Link to="/agendar">Agendar horário</Link></li>
            <li><Link to="/meu-perfil">Minha conta</Link></li>
          </ul>
        </div>
        <div>
          <h4>Contato</h4>
          <ul>
            {config?.endereco && <li><MapPin size={14} /> {config.endereco}</li>}
            {wa && <li><a href={wa} target="_blank" rel="noreferrer"><MessageCircle size={14} /> WhatsApp</a></li>}
            {instagram && <li><a href={instagram} target="_blank" rel="noreferrer"><Instagram size={14} /> Instagram</a></li>}
            {!config?.endereco && !wa && !instagram && <li>Contato em breve.</li>}
          </ul>
        </div>
        <div>
          <h4>Horários</h4>
          {horarios.length === 0 ? (
            <p>Consulte os horários na página inicial.</p>
          ) : (
            <ul>
              {[...horarios].sort((a, b) => a.diaSemana - b.diaSemana).map((h) => (
                <li key={h.diaSemana}>{diaSemanaLabel(h.diaSemana)}: {h.ativo && h.abertura ? `${h.abertura} – ${h.fechamento}` : 'Fechado'}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="container footer-bottom">
        © {new Date().getFullYear()} RD DuCorte — Barbearia em Piracicaba/SP. Todos os direitos reservados.
      </div>
    </footer>
  )
}

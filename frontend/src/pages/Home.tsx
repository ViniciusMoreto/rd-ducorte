import { useEffect, useState } from 'react'
import { Award, Clock, Instagram, MapPin, MessageCircle, ShieldCheck, Star } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { publicApi } from '../services/api'
import type { Configuracoes, HorarioExpediente, Profissional, Servico } from '../types'
import { diaSemanaLabel, getApiErrorMessage, whatsappLink } from '../utils/format'
import ServiceCard from '../components/ServiceCard'
import ProfessionalCard from '../components/ProfessionalCard'
import Loading from '../components/Loading'
import EmptyState from '../components/EmptyState'
import { animateHero, useGsapReveal } from '../hooks/useGsapReveal'

const HERO_IMG = 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=1800&q=80'
const ABOUT_IMG = 'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1200&q=80'

export default function Home() {
  const [servicos, setServicos] = useState<Servico[]>([])
  const [profissionais, setProfissionais] = useState<Profissional[]>([])
  const [horarios, setHorarios] = useState<HorarioExpediente[]>([])
  const [config, setConfig] = useState<Configuracoes | null>(null)
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const location = useLocation()

  useEffect(() => {
    let alive = true
    Promise.allSettled([
      publicApi.servicos(),
      publicApi.profissionais(),
      publicApi.horarios(),
      publicApi.configuracoes(),
    ]).then(([s, p, h, c]) => {
      if (!alive) return
      if (s.status === 'fulfilled') setServicos(s.value.filter((x) => x.ativo !== false))
      if (p.status === 'fulfilled') setProfissionais(p.value.filter((x) => x.ativo !== false))
      if (h.status === 'fulfilled') setHorarios(h.value)
      if (c.status === 'fulfilled') setConfig(c.value)
      if (s.status === 'rejected' && p.status === 'rejected') setErro(getApiErrorMessage(s.reason))
      setLoading(false)
    })
    return () => { alive = false }
  }, [])

  useEffect(() => { animateHero() }, [])
  useGsapReveal([loading, servicos.length, profissionais.length])

  // Âncora /#servicos etc. ao navegar pelo Header
  useEffect(() => {
    if (location.hash) {
      const el = document.querySelector(location.hash)
      if (el) window.setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 100)
    }
  }, [location.hash, loading])

  const wa = whatsappLink(config?.whatsapp)
  const instagram = config?.instagram
    ? config.instagram.startsWith('http') ? config.instagram : `https://instagram.com/${config.instagram.replace('@', '')}`
    : null
  const horariosOrdenados = [...horarios].sort((a, b) => a.diaSemana - b.diaSemana)

  return (
    <>
      <section className="hero">
        <div className="hero-bg" style={{ backgroundImage: `url(${HERO_IMG})` }} />
        <div className="container hero-content">
          <span className="eyebrow hero-anim" style={{ textAlign: 'left' }}>Barbearia · Piracicaba — SP</span>
          <h1 className="hero-anim">RD DuCorte<br /><span>Seu estilo. Sua identidade. Seu corte.</span></h1>
          <p className="lead hero-anim">Mais do que um corte, uma experiência. Qualidade, precisão e estilo em cada detalhe.</p>
          <div className="hero-cta hero-anim">
            <Link className="btn btn-gold" to="/agendar">Agendar meu horário</Link>
            <a className="btn btn-outline" href="#servicos">Conhecer os serviços</a>
          </div>
          <div className="hero-badges hero-anim">
            <span><Star size={16} /> Atendimento premium</span>
            <span><Award size={16} /> Profissionais especializados</span>
            <span><ShieldCheck size={16} /> Agendamento online</span>
          </div>
        </div>
      </section>

      <section id="servicos" className="section">
        <div className="container">
          <span className="eyebrow">Nossos serviços</span>
          <h2 className="section-title">Serviços <span>RD DuCorte</span></h2>
          <div className="gold-line" />
          <p className="section-sub">Escolha o serviço ideal para o seu estilo. Preço e duração sempre claros, sem surpresa.</p>
          {loading ? <Loading /> : erro && servicos.length === 0 ? (
            <div className="error-box">{erro}</div>
          ) : servicos.length === 0 ? (
            <EmptyState title="Nenhum serviço disponível no momento" description="Volte em breve — novos serviços serão publicados aqui." />
          ) : (
            <div className="grid grid-3">{servicos.map((s) => <ServiceCard key={s.id} servico={s} />)}</div>
          )}
        </div>
      </section>

      <section id="sobre" className="section" style={{ background: 'var(--bg-2)' }}>
        <div className="container about-grid">
          <div className="reveal">
            <img className="about-img" src={ABOUT_IMG} alt="Interior da barbearia RD DuCorte" loading="lazy"
              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }} />
          </div>
          <div className="reveal">
            <span className="eyebrow" style={{ textAlign: 'left' }}>Sobre nós</span>
            <h2 style={{ fontSize: 'clamp(1.9rem, 4vw, 2.6rem)' }}>Mais do que um corte, <span style={{ color: 'var(--gold)' }}>uma experiência</span></h2>
            <p style={{ color: 'var(--muted)' }}>
              A RD DuCorte nasceu em Piracicaba com um propósito simples: unir técnica, cuidado e estilo em cada atendimento.
              Aqui, cada cliente é atendido com atenção aos detalhes — do corte à barba, do acabamento ao pós-atendimento.
            </p>
            <p style={{ color: 'var(--muted)' }}>
              Agende online, escolha seu profissional favorito e chegue no horário combinado. O resto é com a gente.
            </p>
            <Link className="btn btn-gold" to="/agendar">Agendar meu horário</Link>
          </div>
        </div>
      </section>

      <section id="profissionais" className="section">
        <div className="container">
          <span className="eyebrow">Nossa equipe</span>
          <h2 className="section-title">Profissionais <span>RD DuCorte</span></h2>
          <div className="gold-line" />
          <p className="section-sub">Conheça quem vai cuidar do seu visual. Escolha seu profissional na hora de agendar.</p>
          {loading ? <Loading /> : profissionais.length === 0 ? (
            <EmptyState title="Nenhum profissional disponível no momento" description="Volte em breve — a equipe será apresentada aqui." />
          ) : (
            <div className="grid grid-3">{profissionais.map((p) => <ProfessionalCard key={p.id} profissional={p} />)}</div>
          )}
        </div>
      </section>

      <section id="horarios" className="section" style={{ background: 'var(--bg-2)' }}>
        <div className="container">
          <span className="eyebrow">Horários de funcionamento</span>
          <h2 className="section-title">Quando <span>estamos abertos</span></h2>
          <div className="gold-line" />
          <div style={{ maxWidth: 560, margin: '2.5rem auto 0' }}>
            {loading ? <Loading /> : horariosOrdenados.length === 0 ? (
              <EmptyState title="Horários ainda não publicados" description="Os horários de funcionamento serão publicados em breve." />
            ) : (
              <ul className="hours-list">
                {horariosOrdenados.map((h) => (
                  <li key={h.diaSemana}>
                    <span><Clock size={15} style={{ color: 'var(--gold)', verticalAlign: -2, marginRight: 6 }} />{diaSemanaLabel(h.diaSemana)}</span>
                    <span>{h.ativo && h.abertura ? `${h.abertura} – ${h.fechamento}` : <span className="closed">Fechado</span>}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section id="contato" className="section">
        <div className="container">
          <span className="eyebrow">Contato</span>
          <h2 className="section-title">Fale <span>com a gente</span></h2>
          <div className="gold-line" />
          <div style={{ maxWidth: 620, margin: '2.5rem auto 0' }}>
            {!config?.endereco && !wa && !instagram && !config?.googleMapsUrl ? (
              <EmptyState title="Contato em breve" description="Os canais de contato da barbearia serão publicados aqui." />
            ) : (
              <>
                {config?.endereco && (
                  <div className="contact-item"><MapPin size={20} /><div><strong>Endereço</strong><br /><span style={{ color: 'var(--muted)' }}>{config.endereco}</span></div></div>
                )}
                {wa && (
                  <div className="contact-item"><MessageCircle size={20} /><div><strong>WhatsApp</strong><br /><a className="link-gold" href={wa} target="_blank" rel="noreferrer">{config?.whatsapp}</a></div></div>
                )}
                {instagram && (
                  <div className="contact-item"><Instagram size={20} /><div><strong>Instagram</strong><br /><a className="link-gold" href={instagram} target="_blank" rel="noreferrer">{config?.instagram}</a></div></div>
                )}
                {config?.googleMapsUrl && (
                  <a className="btn btn-outline" href={config.googleMapsUrl} target="_blank" rel="noreferrer">Ver no Google Maps</a>
                )}
              </>
            )}
          </div>
        </div>
      </section>
    </>
  )
}

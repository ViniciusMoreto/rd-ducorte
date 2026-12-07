import { useEffect, useMemo, useState } from 'react'
import { CalendarCheck, Check, ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { publicApi, userApi } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import type { HorarioExpediente, Profissional, Servico } from '../types'
import { formatBRL, formatDataLonga, getApiErrorMessage, hojeISO } from '../utils/format'
import Loading from '../components/Loading'
import EmptyState from '../components/EmptyState'

const PASSOS = ['Serviço', 'Profissional', 'Data', 'Horário', 'Resumo']

export default function Agendar() {
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { push } = useToast()

  const [servicos, setServicos] = useState<Servico[]>([])
  const [profissionais, setProfissionais] = useState<Profissional[]>([])
  const [horariosExpediente, setHorariosExpediente] = useState<HorarioExpediente[]>([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [passo, setPasso] = useState(1)

  const [servicoId, setServicoId] = useState<string>('')
  const [profissionalId, setProfissionalId] = useState<string>('')
  const [data, setData] = useState('')
  const [slots, setSlots] = useState<string[]>([])
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [slotsErro, setSlotsErro] = useState('')
  const [hora, setHora] = useState('')
  const [confirmando, setConfirmando] = useState(false)
  const [sucesso, setSucesso] = useState(false)

  useEffect(() => {
    let alive = true
    Promise.allSettled([publicApi.servicos(), publicApi.profissionais(), publicApi.horarios()])
      .then(([s, p, h]) => {
        if (!alive) return
        if (s.status === 'fulfilled') setServicos(s.value.filter((x) => x.ativo !== false))
        if (p.status === 'fulfilled') setProfissionais(p.value.filter((x) => x.ativo !== false))
        if (h.status === 'fulfilled') setHorariosExpediente(h.value)
        if (s.status === 'rejected') setErro(getApiErrorMessage(s.reason))
        setLoading(false)
      })
    return () => { alive = false }
  }, [])

  // Pré-seleção via ?servico= / ?profissional=
  useEffect(() => {
    const s = params.get('servico')
    const p = params.get('profissional')
    if (s) { setServicoId(s); setPasso(2) }
    if (p) { setProfissionalId(p) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const servico = useMemo(() => servicos.find((s) => String(s.id) === servicoId), [servicos, servicoId])
  const profissional = useMemo(() => profissionais.find((p) => String(p.id) === profissionalId), [profissionais, profissionalId])

  const diaFechado = (iso: string): boolean => {
    if (!iso) return false
    const [y, m, d] = iso.split('-').map(Number)
    const dow = new Date(y, m - 1, d).getDay()
    if (dow === 0 || dow === 1) return true // Domingo e segunda fechados (backend confirma)
    const h = horariosExpediente.find((x) => x.diaSemana === dow)
    if (h && !h.ativo) return true
    return false
  }

  const buscarSlots = async (profId: string, servId: string, dataIso: string) => {
    setSlotsLoading(true); setSlotsErro(''); setSlots([]); setHora('')
    try {
      const res = await publicApi.disponibilidade({ professionalId: profId, serviceId: servId, data: dataIso })
      setSlots(res.slots ?? [])
    } catch (e) {
      setSlotsErro(getApiErrorMessage(e))
    } finally { setSlotsLoading(false) }
  }

  const escolherData = (iso: string) => {
    setData(iso)
    if (iso && servicoId && profissionalId && !diaFechado(iso)) {
      buscarSlots(profissionalId, servicoId, iso)
    }
  }

  const confirmar = async () => {
    if (!user) {
      navigate('/login', { state: { from: '/agendar' } })
      push('Faça login para confirmar o agendamento.', 'info')
      return
    }
    if (!servico || !profissional || !data || !hora) return
    setConfirmando(true)
    try {
      // O backend espera data (AAAA-MM-DD) + hora (HH:MM) em São Paulo.
      await userApi.criarAgendamento({ professionalId: profissional.id, serviceId: servico.id, data, hora })
      setSucesso(true)
      push('Agendamento confirmado!', 'success')
    } catch (e) {
      push(getApiErrorMessage(e), 'error')
    } finally { setConfirmando(false) }
  }

  if (loading) return <div className="container"><Loading text="Carregando serviços e profissionais..." /></div>

  if (sucesso && servico && profissional) {
    return (
      <div className="container" style={{ padding: '4rem 0', textAlign: 'center', maxWidth: 560 }}>
        <div className="icon-circle" style={{ margin: '0 auto 1rem', width: 72, height: 72 }}><CalendarCheck size={34} /></div>
        <h1>Agendamento confirmado!</h1>
        <p style={{ color: 'var(--muted)' }}>
          {servico.nome} com {profissional.nome} — {formatDataLonga(data)} às {hora}.
          Chegue com alguns minutos de antecedência.
        </p>
        <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link className="btn btn-gold" to="/meu-perfil">Ver meus agendamentos</Link>
          <Link className="btn btn-outline" to="/">Voltar ao início</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="container" style={{ padding: '3rem 0 4rem', maxWidth: 860 }}>
      <span className="eyebrow" style={{ textAlign: 'left' }}>Agendamento online</span>
      <h1>Agendar horário</h1>
      <p style={{ color: 'var(--muted)' }}>Escolha o serviço, o profissional, a data e o horário. A confirmação exige login.</p>

      <div className="steps">
        {PASSOS.map((label, i) => (
          <div key={label} className={`step ${passo === i + 1 ? 'active' : passo > i + 1 ? 'done' : ''}`}>
            {passo > i + 1 ? <Check size={14} /> : `${i + 1}. `}{label}
          </div>
        ))}
      </div>

      {erro && <div className="error-box" style={{ marginBottom: '1rem' }}>{erro}</div>}

      {passo === 1 && (
        <>
          <h2>1. Escolha o serviço</h2>
          {servicos.length === 0 ? (
            <EmptyState title="Nenhum serviço disponível" description="Ainda não há serviços publicados para agendamento." />
          ) : (
            <div className="choice-grid">
              {servicos.map((s) => (
                <button key={s.id} type="button" className={`choice ${servicoId === String(s.id) ? 'selected' : ''}`}
                  onClick={() => setServicoId(String(s.id))}>
                  <strong style={{ fontFamily: 'var(--font-title)', fontSize: '1.15rem' }}>{s.nome}</strong>
                  {s.descricao && <div style={{ color: 'var(--muted)', fontSize: '0.9rem', margin: '0.4rem 0' }}>{s.descricao}</div>}
                  <div style={{ color: 'var(--gold-light)', fontWeight: 700 }}>{formatBRL(s.preco)} · {s.duracaoMin} min</div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {passo === 2 && (
        <>
          <h2>2. Escolha o profissional</h2>
          {profissionais.length === 0 ? (
            <EmptyState title="Nenhum profissional disponível" description="Ainda não há profissionais publicados para agendamento." />
          ) : (
            <div className="choice-grid">
              {profissionais.map((p) => (
                <button key={p.id} type="button" className={`choice ${profissionalId === String(p.id) ? 'selected' : ''}`}
                  onClick={() => setProfissionalId(String(p.id))}>
                  <strong style={{ fontFamily: 'var(--font-title)', fontSize: '1.15rem' }}>{p.nome}</strong>
                  {p.descricao && <div style={{ color: 'var(--muted)', fontSize: '0.9rem', margin: '0.4rem 0' }}>{p.descricao}</div>}
                  <div style={{ color: 'var(--gold-light)', fontSize: '0.9rem' }}>
                    {(Array.isArray(p.especialidades) ? p.especialidades.join(', ') : p.especialidades) || 'Barbearia'}
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {passo === 3 && (
        <>
          <h2>3. Escolha a data</h2>
          <div className="form" style={{ maxWidth: 420 }}>
            <div className="field">
              <label htmlFor="data">Data do atendimento</label>
              <input id="data" type="date" min={hojeISO()} value={data} onChange={(e) => escolherData(e.target.value)} />
              <p className="hint">Não atendemos aos domingos e segundas-feiras. Datas passadas não são permitidas.</p>
            </div>
            {data && diaFechado(data) && (
              <div className="error-box">A barbearia não abre neste dia. Escolha outra data (terça a sábado).</div>
            )}
          </div>
        </>
      )}

      {passo === 4 && (
        <>
          <h2>4. Escolha o horário</h2>
          <p style={{ color: 'var(--muted)' }}>{servico?.nome} · {profissional?.nome} · {formatDataLonga(data)}</p>
          {slotsLoading ? <Loading text="Buscando horários disponíveis..." /> : slotsErro ? (
            <div className="error-box">{slotsErro}</div>
          ) : slots.length === 0 ? (
            <EmptyState title="Nenhum horário disponível nesta data" description="Tente outra data ou outro profissional." />
          ) : (
            <div className="slots">
              {slots.map((s) => (
                <button key={s} type="button" className={`slot ${hora === s ? 'selected' : ''}`} onClick={() => setHora(s)}>{s}</button>
              ))}
            </div>
          )}
        </>
      )}

      {passo === 5 && servico && profissional && (
        <>
          <h2>5. Revise e confirme</h2>
          <div className="summary">
            <dl>
              <dt>Serviço</dt><dd>{servico.nome}</dd>
              <dt>Profissional</dt><dd>{profissional.nome}</dd>
              <dt>Data</dt><dd>{formatDataLonga(data)}</dd>
              <dt>Horário</dt><dd>{hora}</dd>
              <dt>Duração</dt><dd>{servico.duracaoMin} min</dd>
              <dt>Preço</dt><dd>{formatBRL(servico.preco)}</dd>
            </dl>
          </div>
          {!user && (
            <p style={{ marginTop: '1rem', color: 'var(--muted)' }}>
              Você precisa <Link className="link-gold" to="/login" state={{ from: location.pathname }}>entrar na sua conta</Link> para confirmar.
              Se ainda não tem conta, <Link className="link-gold" to="/cadastro">crie uma gratuitamente</Link>.
            </p>
          )}
        </>
      )}

      <div className="wizard-nav">
        <button type="button" className="btn btn-ghost" disabled={passo === 1} onClick={() => setPasso(passo - 1)}>
          <ChevronLeft size={16} /> Voltar
        </button>
        {passo < 5 ? (
          <button type="button" className="btn btn-gold"
            disabled={(passo === 1 && !servicoId) || (passo === 2 && !profissionalId) || (passo === 3 && (!data || diaFechado(data))) || (passo === 4 && !hora)}
            onClick={() => {
              if (passo === 3 && data && servicoId && profissionalId) buscarSlots(profissionalId, servicoId, data)
              setPasso(passo + 1)
            }}>
            Continuar <ChevronRight size={16} />
          </button>
        ) : (
          <button type="button" className="btn btn-gold" disabled={confirmando || !hora} onClick={confirmar}>
            {confirmando ? 'Confirmando...' : user ? 'Confirmar agendamento' : 'Entrar e confirmar'}
          </button>
        )}
      </div>
    </div>
  )
}

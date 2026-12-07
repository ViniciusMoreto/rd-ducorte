import { useEffect, useState, type FormEvent } from 'react'
import { adminApi } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import type { Bloqueio, HorarioExpediente, Pausa } from '../../types'
import { diaSemanaLabel, formatData, getApiErrorMessage, hojeISO } from '../../utils/format'
import Loading from '../../components/Loading'
import EmptyState from '../../components/EmptyState'

const DIAS = [0, 1, 2, 3, 4, 5, 6]

export default function HorariosAdmin() {
  const { push } = useToast()
  const [lista, setLista] = useState<HorarioExpediente[]>([])
  const [bloqueios, setBloqueios] = useState<Bloqueio[]>([])
  const [pausas, setPausas] = useState<Pausa[]>([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState<number | null>(null)
  const [bloqueioData, setBloqueioData] = useState('')
  const [bloqueioMotivo, setBloqueioMotivo] = useState('')
  const [pausaDia, setPausaDia] = useState('')
  const [pausaInicio, setPausaInicio] = useState('12:30')
  const [pausaFim, setPausaFim] = useState('13:30')
  const [pausaDescricao, setPausaDescricao] = useState('Almoço')

  const carregar = async () => {
    setLoading(true)
    try {
      const res = await adminApi.listarHorarios()
      setLista(Array.isArray(res) ? res : [])
      setBloqueios(await adminApi.listarBloqueios())
      setPausas(await adminApi.listarPausas())
    } catch (e) { setErro(getApiErrorMessage(e)) } finally { setLoading(false) }
  }
  useEffect(() => { carregar() }, [])

  const atualizar = (dia: number, patch: Partial<HorarioExpediente>) =>
    setLista((l) => l.map((h) => (h.diaSemana === dia ? { ...h, ...patch } : h)))

  const salvarDia = async (h: HorarioExpediente) => {
    setSalvando(h.diaSemana)
    try {
      if (h.id) await adminApi.atualizarHorario(h.id, { diaSemana: h.diaSemana, abertura: h.abertura, fechamento: h.fechamento, ativo: h.ativo })
      else await adminApi.criarHorario({ diaSemana: h.diaSemana, abertura: h.abertura, fechamento: h.fechamento, ativo: h.ativo })
      push(`Horário de ${diaSemanaLabel(h.diaSemana)} salvo.`, 'success')
      carregar()
    } catch (e) { push(getApiErrorMessage(e), 'error') } finally { setSalvando(null) }
  }

  const criarBloqueio = async (e: FormEvent) => {
    e.preventDefault()
    if (!bloqueioData) return
    try {
      await adminApi.criarBloqueio({ data: bloqueioData, motivo: bloqueioMotivo || undefined })
      push('Dia bloqueado.', 'success')
      setBloqueioData(''); setBloqueioMotivo('')
      carregar()
    } catch (err) { push(getApiErrorMessage(err), 'error') }
  }

  const removerBloqueio = async (id: string | number) => {
    try { await adminApi.excluirBloqueio(id); push('Bloqueio removido.', 'success'); carregar() }
    catch (e) { push(getApiErrorMessage(e), 'error') }
  }

  const criarPausa = async (e: FormEvent) => {
    e.preventDefault()
    if (!pausaInicio || !pausaFim) return
    try {
      await adminApi.criarPausa({
        diaSemana: pausaDia === '' ? null : Number(pausaDia),
        inicio: pausaInicio,
        fim: pausaFim,
        descricao: pausaDescricao.trim() || null,
      })
      push('Pausa criada.', 'success')
      setPausaDia(''); setPausaInicio('12:30'); setPausaFim('13:30'); setPausaDescricao('Almoço')
      carregar()
    } catch (err) { push(getApiErrorMessage(err), 'error') }
  }

  const removerPausa = async (id: string | number) => {
    try { await adminApi.excluirPausa(id); push('Pausa removida.', 'success'); carregar() }
    catch (e) { push(getApiErrorMessage(e), 'error') }
  }

  const porDia = (dia: number): HorarioExpediente =>
    lista.find((h) => h.diaSemana === dia) ?? { diaSemana: dia, abertura: '09:00', fechamento: '19:00', ativo: dia !== 0 && dia !== 1 }

  return (
    <div>
      <h1>Horários</h1>
      <p style={{ color: 'var(--muted)' }}>Defina o expediente por dia da semana e bloqueie dias específicos.</p>
      {loading ? <Loading /> : erro ? <div className="error-box">{erro}</div> : (
        <>
          <div className="grid grid-2">
            {DIAS.map((dia) => {
              const h = porDia(dia)
              return (
                <section key={dia} className="card">
                  <h3>{diaSemanaLabel(dia)}</h3>
                  <div className="form-row">
                    <div className="field"><label htmlFor={`ab-${dia}`}>Abertura</label><input id={`ab-${dia}`} type="time" value={h.abertura ?? ''} disabled={!h.ativo} onChange={(e) => atualizar(dia, { abertura: e.target.value })} /></div>
                    <div className="field"><label htmlFor={`fe-${dia}`}>Fechamento</label><input id={`fe-${dia}`} type="time" value={h.fechamento ?? ''} disabled={!h.ativo} onChange={(e) => atualizar(dia, { fechamento: e.target.value })} /></div>
                  </div>
                  <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', margin: '0.8rem 0' }}>
                    <input type="checkbox" checked={h.ativo} onChange={(e) => atualizar(dia, { ativo: e.target.checked })} /> Aberto neste dia
                  </label>
                  <button type="button" className="btn btn-gold btn-sm" disabled={salvando === dia} onClick={() => salvarDia(h)}>
                    {salvando === dia ? 'Salvando...' : 'Salvar dia'}
                  </button>
                </section>
              )
            })}
          </div>

          <section className="card" style={{ marginTop: '1.6rem' }}>
            <h2>Pausas fixas (almoço e intervalos)</h2>
            <p style={{ color: 'var(--muted)' }}>Pausas recorrentes valem para todos os profissionais. Sem dia selecionado, a pausa vale todos os dias.</p>
            <form className="form" onSubmit={criarPausa}>
              <div className="form-row">
                <div className="field"><label htmlFor="pdia">Dia da semana</label>
                  <select id="pdia" value={pausaDia} onChange={(e) => setPausaDia(e.target.value)}>
                    <option value="">Todos os dias</option>
                    {DIAS.map((d) => <option key={d} value={d}>{diaSemanaLabel(d)}</option>)}
                  </select>
                </div>
                <div className="field"><label htmlFor="pini">Início</label><input id="pini" type="time" value={pausaInicio} onChange={(e) => setPausaInicio(e.target.value)} required /></div>
                <div className="field"><label htmlFor="pfim">Fim</label><input id="pfim" type="time" value={pausaFim} onChange={(e) => setPausaFim(e.target.value)} required /></div>
                <div className="field"><label htmlFor="pdesc">Descrição</label><input id="pdesc" value={pausaDescricao} onChange={(e) => setPausaDescricao(e.target.value)} placeholder="Ex.: Almoço" /></div>
              </div>
              <button className="btn btn-outline">Adicionar pausa</button>
            </form>
            <h3 style={{ marginTop: '1.5rem' }}>Pausas cadastradas</h3>
            {pausas.length === 0 ? (
              <p style={{ color: 'var(--muted)' }}>Nenhuma pausa cadastrada.</p>
            ) : (
              <ul style={{ paddingLeft: '1.1rem' }}>
                {pausas.map((p) => (
                  <li key={p.id} style={{ marginBottom: '0.5rem' }}>
                    {p.diaSemana == null ? 'Todos os dias' : diaSemanaLabel(p.diaSemana)}: {p.inicio} – {p.fim}{p.descricao ? ` — ${p.descricao}` : ''}
                    {' '}<button type="button" className="btn btn-danger btn-sm" onClick={() => p.id && removerPausa(p.id)}>Remover</button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card" style={{ marginTop: '1.6rem' }}>
            <h2>Bloquear um dia</h2>
            <form className="form" onSubmit={criarBloqueio}>
              <div className="form-row">
                <div className="field"><label htmlFor="bdata">Data</label><input id="bdata" type="date" min={hojeISO()} value={bloqueioData} onChange={(e) => setBloqueioData(e.target.value)} required /></div>
                <div className="field"><label htmlFor="bmotivo">Motivo (opcional)</label><input id="bmotivo" value={bloqueioMotivo} onChange={(e) => setBloqueioMotivo(e.target.value)} placeholder="Ex.: Feriado" /></div>
              </div>
              <button className="btn btn-outline">Bloquear dia</button>
            </form>
            <h3 style={{ marginTop: '1.5rem' }}>Dias bloqueados</h3>
            {bloqueios.length === 0 ? (
              <p style={{ color: 'var(--muted)' }}>Nenhum dia bloqueado.</p>
            ) : (
              <ul style={{ paddingLeft: '1.1rem' }}>
                {bloqueios.map((b) => (
                  <li key={b.id} style={{ marginBottom: '0.5rem' }}>
                    {formatData(b.data ?? b.dataInicio)} {b.motivo ? `— ${b.motivo}` : ''}
                    {' '}<button type="button" className="btn btn-danger btn-sm" onClick={() => b.id && removerBloqueio(b.id)}>Remover</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <p style={{ color: 'var(--muted)', fontSize: '0.88rem', marginTop: '1rem' }}>
            Bloqueios por profissional (folga individual) são gerenciados pela API em /api/schedules/bloqueios.
          </p>
        </>
      )}
      {!loading && lista.length === 0 && !erro && <EmptyState title="Nenhum expediente cadastrado" description="Configure os horários de cada dia da semana acima." />}
    </div>
  )
}

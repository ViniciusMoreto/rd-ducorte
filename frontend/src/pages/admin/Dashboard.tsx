import { useEffect, useState } from 'react'
import { adminApi } from '../../services/api'
import type { DashboardData } from '../../types'
import { formatBRL, formatDataHora, getApiErrorMessage, hojeISO, statusLabel } from '../../utils/format'
import Loading from '../../components/Loading'
import EmptyState from '../../components/EmptyState'

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [inicio, setInicio] = useState(() => { const d = new Date(); d.setDate(1); return d.toISOString().slice(0, 10) })
  const [fim, setFim] = useState(hojeISO())

  const carregar = async () => {
    setLoading(true)
    try {
      const res = await adminApi.dashboard(inicio, fim)
      setData(res)
    } catch (e) { setErro(getApiErrorMessage(e)) } finally { setLoading(false) }
  }

  useEffect(() => { carregar() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const top = data?.servicosMaisSolicitados ?? []
  const maxTop = Math.max(1, ...top.map((t) => t.total ?? t.quantidade ?? 0))

  return (
    <div>
      <h1>Dashboard</h1>
      <p style={{ color: 'var(--muted)' }}>Visão geral da barbearia.</p>
      <div className="filters">
        <div className="field"><label htmlFor="inicio">Início</label><input id="inicio" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} /></div>
        <div className="field"><label htmlFor="fim">Fim</label><input id="fim" type="date" value={fim} onChange={(e) => setFim(e.target.value)} /></div>
        <button type="button" className="btn btn-gold" onClick={carregar}>Filtrar período</button>
      </div>
      {loading ? <Loading /> : erro ? <div className="error-box">{erro}</div> : !data ? (
        <EmptyState title="Sem dados do painel" description="O painel ainda não retornou indicadores." />
      ) : (
        <>
          <div className="kpi-grid">
            <div className="kpi"><div className="label">Total de clientes</div><div className="value">{data.totalClientes ?? 0}</div></div>
            <div className="kpi"><div className="label">Agendamentos hoje</div><div className="value">{data.agendamentosHoje ?? 0}</div></div>
            <div className="kpi"><div className="label">Pendentes / Confirmados</div><div className="value">{data.pendentes ?? 0} / {data.confirmados ?? 0}</div></div>
            <div className="kpi"><div className="label">Receita estimada</div><div className="value">{formatBRL(data.receitaEstimada ?? 0)}</div></div>
          </div>
          <div className="grid grid-2" style={{ alignItems: 'start' }}>
            <section className="card">
              <h2>Serviços mais solicitados</h2>
              {top.length === 0 ? <p style={{ color: 'var(--muted)' }}>Ainda não há dados de serviços no período.</p> : top.map((t) => {
                const total = t.total ?? t.quantidade ?? 0
                return (
                  <div key={t.nome} className="chart-bar-row">
                    <span className="name">{t.nome}</span>
                    <div className="chart-track"><div className="chart-fill" style={{ width: `${(total / maxTop) * 100}%` }} /></div>
                    <span className="chart-val">{total}</span>
                  </div>
                )
              })}
              {(data.cancelados ?? 0) > 0 && <p style={{ color: 'var(--muted)', marginTop: '1rem' }}>Cancelados no período: {data.cancelados}</p>}
            </section>
            <section className="card">
              <h2>Próximos atendimentos</h2>
              {(data.proximosAtendimentos ?? []).length === 0 ? (
                <p style={{ color: 'var(--muted)' }}>Nenhum atendimento próximo.</p>
              ) : (data.proximosAtendimentos ?? []).slice(0, 8).map((a) => (
                <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '0.8rem', borderBottom: '1px solid #262626', padding: '0.6rem 0' }}>
                  <div>
                    <strong>{a.servico?.nome ?? 'Serviço'}</strong>
                    <div style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>{a.cliente?.nome ?? a.usuario?.nome ?? ''} · {a.profissional?.nome ?? ''}</div>
                    <div style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>{formatDataHora(a.dataHora)}</div>
                  </div>
                  <span className={`badge badge-${a.status}`}>{statusLabel(a.status)}</span>
                </div>
              ))}
            </section>
          </div>
        </>
      )}
    </div>
  )
}

import { useEffect, useState } from 'react'
import { adminApi, publicApi } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import type { Agendamento, Profissional } from '../../types'
import { formatBRL, formatDataHora, getApiErrorMessage, hojeISO, statusLabel } from '../../utils/format'
import Loading from '../../components/Loading'
import EmptyState from '../../components/EmptyState'
import Modal from '../../components/Modal'

export default function AgendamentosAdmin() {
  const { push } = useToast()
  const [lista, setLista] = useState<Agendamento[]>([])
  const [profissionais, setProfissionais] = useState<Profissional[]>([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [data, setData] = useState(hojeISO())
  const [professionalId, setProfessionalId] = useState('')
  const [status, setStatus] = useState('')
  const [busca, setBusca] = useState('')
  const [alvo, setAlvo] = useState<{ id: string | number; novoStatus: string } | null>(null)
  const [aplicando, setAplicando] = useState(false)

  const carregar = async () => {
    setLoading(true)
    try {
      const res = await adminApi.agendamentos({ data: data || undefined, professionalId: professionalId || undefined, status: status || undefined, busca: busca || undefined })
      setLista(Array.isArray(res) ? res : [])
    } catch (e) { setErro(getApiErrorMessage(e)) } finally { setLoading(false) }
  }

  useEffect(() => {
    publicApi.profissionais().then(setProfissionais).catch(() => setProfissionais([]))
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const aplicarStatus = async () => {
    if (!alvo) return
    setAplicando(true)
    try {
      await adminApi.atualizarAgendamento(alvo.id, { status: alvo.novoStatus })
      push(`Agendamento ${statusLabel(alvo.novoStatus).toLowerCase()}.`, 'success')
      setAlvo(null)
      carregar()
    } catch (e) { push(getApiErrorMessage(e), 'error') } finally { setAplicando(false) }
  }

  return (
    <div>
      <h1>Agendamentos</h1>
      <p style={{ color: 'var(--muted)' }}>Confirme, rejeite ou cancele agendamentos.</p>
      <div className="filters">
        <div className="field"><label htmlFor="data">Data</label><input id="data" type="date" value={data} onChange={(e) => setData(e.target.value)} /></div>
        <div className="field"><label htmlFor="prof">Profissional</label>
          <select id="prof" value={professionalId} onChange={(e) => setProfessionalId(e.target.value)}>
            <option value="">Todos</option>
            {profissionais.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </div>
        <div className="field"><label htmlFor="status">Status</label>
          <select id="status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Todos</option>
            <option value="PENDENTE">Pendente</option>
            <option value="CONFIRMADO">Confirmado</option>
            <option value="CANCELADO">Cancelado</option>
            <option value="REJEITADO">Rejeitado</option>
          </select>
        </div>
        <div className="field"><label htmlFor="busca">Buscar cliente / serviço</label><input id="busca" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome do cliente..." /></div>
        <button type="button" className="btn btn-gold" onClick={carregar}>Filtrar</button>
      </div>
      {loading ? <Loading /> : erro ? <div className="error-box">{erro}</div> : lista.length === 0 ? (
        <EmptyState title="Nenhum agendamento encontrado" description="Ajuste os filtros ou tente outra data." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Data / hora</th><th>Cliente</th><th>Serviço</th><th>Profissional</th><th>Preço</th><th>Status</th><th>Ações</th></tr></thead>
            <tbody>
              {lista.map((a) => (
                <tr key={a.id}>
                  <td>{formatDataHora(a.dataHora)}</td>
                  <td>{a.cliente?.nome ?? a.usuario?.nome ?? '—'}<br /><small style={{ color: 'var(--muted)' }}>{a.cliente?.telefone ?? a.usuario?.telefone ?? ''}</small></td>
                  <td>{a.servico?.nome ?? '—'}</td>
                  <td>{a.profissional?.nome ?? '—'}</td>
                  <td>{a.preco != null ? formatBRL(a.preco) : '—'}</td>
                  <td><span className={`badge badge-${a.status}`}>{statusLabel(a.status)}</span></td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {a.status === 'PENDENTE' && <>
                        <button type="button" className="btn btn-gold btn-sm" onClick={() => setAlvo({ id: a.id, novoStatus: 'CONFIRMADO' })}>Confirmar</button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAlvo({ id: a.id, novoStatus: 'REJEITADO' })}>Rejeitar</button>
                      </>}
                      {(a.status === 'PENDENTE' || a.status === 'CONFIRMADO') && <button type="button" className="btn btn-danger btn-sm" onClick={() => setAlvo({ id: a.id, novoStatus: 'CANCELADO' })}>Cancelar</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {alvo && (
        <Modal title="Alterar status do agendamento?" onClose={() => setAlvo(null)}>
          <p>Confirma alterar o status para <strong>{statusLabel(alvo.novoStatus)}</strong>?</p>
          <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={() => setAlvo(null)}>Voltar</button>
            <button type="button" className="btn btn-gold" disabled={aplicando} onClick={aplicarStatus}>{aplicando ? 'Aplicando...' : 'Confirmar'}</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

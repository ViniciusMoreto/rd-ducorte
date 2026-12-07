import { useEffect, useState } from 'react'
import { adminApi } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import type { Cliente } from '../../types'
import { formatData, formatDataHora, getApiErrorMessage, statusLabel } from '../../utils/format'
import Loading from '../../components/Loading'
import EmptyState from '../../components/EmptyState'
import Modal from '../../components/Modal'

export default function ClientesAdmin() {
  const { push } = useToast()
  const [lista, setLista] = useState<Cliente[]>([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')
  const [detalhe, setDetalhe] = useState<Cliente | null>(null)
  const [detalheLoading, setDetalheLoading] = useState(false)
  const [excluirId, setExcluirId] = useState<string | number | null>(null)

  const carregar = async (q?: string) => {
    setLoading(true)
    try {
      const res = await adminApi.clientes(q || undefined)
      setLista(Array.isArray(res) ? res : [])
    } catch (e) { setErro(getApiErrorMessage(e)) } finally { setLoading(false) }
  }

  useEffect(() => { carregar() }, [])

  const abrirDetalhe = async (id: string | number) => {
    setDetalheLoading(true)
    try {
      const c = await adminApi.cliente(id)
      setDetalhe(c)
    } catch (e) { push(getApiErrorMessage(e), 'error') } finally { setDetalheLoading(false) }
  }

  const excluir = async () => {
    if (!excluirId) return
    try {
      await adminApi.excluirCliente(excluirId)
      push('Cliente excluído.', 'success')
      setExcluirId(null)
      carregar(busca)
    } catch (e) { push(getApiErrorMessage(e), 'error') }
  }

  return (
    <div>
      <h1>Clientes</h1>
      <p style={{ color: 'var(--muted)' }}>Busque clientes e veja o histórico de agendamentos.</p>
      <div className="filters">
        <div className="field"><label htmlFor="busca">Buscar por nome ou e-mail</label><input id="busca" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome ou e-mail..." /></div>
        <button type="button" className="btn btn-gold" onClick={() => carregar(busca)}>Buscar</button>
      </div>
      {loading ? <Loading /> : erro ? <div className="error-box">{erro}</div> : lista.length === 0 ? (
        <EmptyState title="Nenhum cliente encontrado" description="Ajuste a busca ou aguarde novos cadastros." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Nome</th><th>E-mail</th><th>Telefone</th><th>Desde</th><th>Ações</th></tr></thead>
            <tbody>
              {lista.map((c) => (
                <tr key={c.id}>
                  <td>{c.nome}</td><td>{c.email}</td><td>{c.telefone ?? '—'}</td><td>{formatData(c.criadoEm ?? c.createdAt)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      <button type="button" className="btn btn-gold btn-sm" onClick={() => abrirDetalhe(c.id)}>{detalheLoading ? '...' : 'Detalhes'}</button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => setExcluirId(c.id)}>Excluir</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {detalhe && (
        <Modal title={detalhe.nome} onClose={() => setDetalhe(null)}>
          <p style={{ color: 'var(--muted)' }}>{detalhe.email} · {detalhe.telefone ?? 'sem telefone'} · Cliente desde {formatData(detalhe.criadoEm ?? detalhe.createdAt)}</p>
          <h3>Histórico de agendamentos</h3>
          {(detalhe.agendamentos ?? []).length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>Nenhum agendamento registrado.</p>
          ) : (
            <ul style={{ paddingLeft: '1.1rem' }}>
              {detalhe.agendamentos!.map((a) => (
                <li key={a.id} style={{ marginBottom: '0.5rem' }}>
                  {a.servico?.nome ?? 'Serviço'} com {a.profissional?.nome ?? ''} — {formatDataHora(a.dataHora)} · <span className={`badge badge-${a.status}`}>{statusLabel(a.status)}</span>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}

      {excluirId !== null && (
        <Modal title="Excluir cliente?" onClose={() => setExcluirId(null)}>
          <p>Tem certeza? O cliente e o acesso dele serão removidos. Essa ação não pode ser desfeita.</p>
          <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={() => setExcluirId(null)}>Voltar</button>
            <button type="button" className="btn btn-danger" onClick={excluir}>Sim, excluir</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

import { useEffect, useState, type FormEvent } from 'react'
import { adminApi } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import type { Servico } from '../../types'
import { formatBRL, getApiErrorMessage } from '../../utils/format'
import Loading from '../../components/Loading'
import EmptyState from '../../components/EmptyState'
import Modal from '../../components/Modal'

const VAZIO = { nome: '', descricao: '', preco: '', duracaoMin: '', ativo: true }

export default function ServicosAdmin() {
  const { push } = useToast()
  const [lista, setLista] = useState<Servico[]>([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [modal, setModal] = useState<'novo' | 'editar' | null>(null)
  const [editando, setEditando] = useState<Servico | null>(null)
  const [form, setForm] = useState(VAZIO)
  const [salvando, setSalvando] = useState(false)
  const [excluirId, setExcluirId] = useState<string | number | null>(null)

  const carregar = async () => {
    setLoading(true)
    try { setLista(await adminApi.listarServicos()) } catch (e) { setErro(getApiErrorMessage(e)) } finally { setLoading(false) }
  }
  useEffect(() => { carregar() }, [])

  const abrirNovo = () => { setEditando(null); setForm(VAZIO); setModal('novo') }
  const abrirEditar = (s: Servico) => {
    setEditando(s)
    setForm({ nome: s.nome, descricao: s.descricao ?? '', preco: String(s.preco), duracaoMin: String(s.duracaoMin), ativo: s.ativo })
    setModal('editar')
  }

  const salvar = async (e: FormEvent) => {
    e.preventDefault(); setSalvando(true)
    const payload = { nome: form.nome.trim(), descricao: form.descricao.trim() || undefined, preco: Number(form.preco), precoCentavos: Math.round(Number(form.preco) * 100), duracaoMin: Number(form.duracaoMin), ativo: form.ativo }
    try {
      if (editando) await adminApi.atualizarServico(editando.id, payload)
      else await adminApi.criarServico(payload)
      push('Serviço salvo com sucesso.', 'success')
      setModal(null); carregar()
    } catch (err) { push(getApiErrorMessage(err), 'error') } finally { setSalvando(false) }
  }

  const alternarAtivo = async (s: Servico) => {
    try {
      await adminApi.atualizarServico(s.id, { ativo: !s.ativo })
      push(s.ativo ? 'Serviço desativado.' : 'Serviço ativado.', 'success')
      carregar()
    } catch (e) { push(getApiErrorMessage(e), 'error') }
  }

  const excluir = async () => {
    if (!excluirId) return
    try { await adminApi.excluirServico(excluirId); push('Serviço excluído.', 'success'); setExcluirId(null); carregar() }
    catch (e) { push(getApiErrorMessage(e), 'error') }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <div><h1>Serviços</h1><p style={{ color: 'var(--muted)' }}>Cadastre e gerencie os serviços da barbearia.</p></div>
        <button type="button" className="btn btn-gold" onClick={abrirNovo}>Novo serviço</button>
      </div>
      {loading ? <Loading /> : erro ? <div className="error-box">{erro}</div> : lista.length === 0 ? (
        <EmptyState title="Nenhum serviço cadastrado" description="Crie o primeiro serviço para aparecer na página inicial e no agendamento." action={<button type="button" className="btn btn-gold btn-sm" onClick={abrirNovo}>Criar serviço</button>} />
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Nome</th><th>Preço</th><th>Duração</th><th>Status</th><th>Ações</th></tr></thead>
            <tbody>
              {lista.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.nome}</strong><br /><small style={{ color: 'var(--muted)' }}>{s.descricao ?? ''}</small></td>
                  <td>{formatBRL(s.preco)}</td><td>{s.duracaoMin} min</td>
                  <td>{s.ativo ? <span className="badge badge-CONFIRMADO">Ativo</span> : <span className="badge badge-CANCELADO">Inativo</span>}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-gold btn-sm" onClick={() => abrirEditar(s)}>Editar</button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => alternarAtivo(s)}>{s.ativo ? 'Desativar' : 'Ativar'}</button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => setExcluirId(s.id)}>Excluir</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <Modal title={modal === 'novo' ? 'Novo serviço' : 'Editar serviço'} onClose={() => setModal(null)}>
          <form className="form" onSubmit={salvar}>
            <div className="field"><label htmlFor="nome">Nome</label><input id="nome" required value={form.nome} onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))} placeholder="Ex.: Corte social" /></div>
            <div className="field"><label htmlFor="descricao">Descrição</label><textarea id="descricao" rows={3} value={form.descricao} onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))} placeholder="Descrição do serviço" /></div>
            <div className="form-row">
              <div className="field"><label htmlFor="preco">Preço (R$)</label><input id="preco" type="number" min="0" step="0.01" required value={form.preco} onChange={(e) => setForm((f) => ({ ...f, preco: e.target.value }))} /></div>
              <div className="field"><label htmlFor="duracaoMin">Duração (min)</label><input id="duracaoMin" type="number" min="5" step="5" required value={form.duracaoMin} onChange={(e) => setForm((f) => ({ ...f, duracaoMin: e.target.value }))} /></div>
            </div>
            <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <input type="checkbox" checked={form.ativo} onChange={(e) => setForm((f) => ({ ...f, ativo: e.target.checked }))} /> Ativo (visível para agendamento)
            </label>
            <button className="btn btn-gold" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar'}</button>
          </form>
        </Modal>
      )}

      {excluirId !== null && (
        <Modal title="Excluir serviço?" onClose={() => setExcluirId(null)}>
          <p>Tem certeza? Essa ação não pode ser desfeita.</p>
          <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={() => setExcluirId(null)}>Voltar</button>
            <button type="button" className="btn btn-danger" onClick={excluir}>Sim, excluir</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

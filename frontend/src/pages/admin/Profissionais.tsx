import { useEffect, useState, type FormEvent } from 'react'
import { adminApi } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import type { Profissional } from '../../types'
import { especialidadesTexto, getApiErrorMessage, iniciais } from '../../utils/format'
import Loading from '../../components/Loading'
import EmptyState from '../../components/EmptyState'
import Modal from '../../components/Modal'

export default function ProfissionaisAdmin() {
  const { push } = useToast()
  const [lista, setLista] = useState<Profissional[]>([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [modal, setModal] = useState(false)
  const [editando, setEditando] = useState<Profissional | null>(null)
  const [nome, setNome] = useState('')
  const [especialidades, setEspecialidades] = useState('')
  const [descricao, setDescricao] = useState('')
  const [ativo, setAtivo] = useState(true)
  const [foto, setFoto] = useState<File | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [excluirId, setExcluirId] = useState<string | number | null>(null)

  const carregar = async () => {
    setLoading(true)
    try { setLista(await adminApi.listarProfissionais()) } catch (e) { setErro(getApiErrorMessage(e)) } finally { setLoading(false) }
  }
  useEffect(() => { carregar() }, [])

  const abrirNovo = () => { setEditando(null); setNome(''); setEspecialidades(''); setDescricao(''); setAtivo(true); setFoto(null); setModal(true) }
  const abrirEditar = (p: Profissional) => {
    setEditando(p); setNome(p.nome); setEspecialidades(especialidadesTexto(p.especialidades)); setDescricao(p.descricao ?? ''); setAtivo(p.ativo); setFoto(null); setModal(true)
  }

  const salvar = async (e: FormEvent) => {
    e.preventDefault(); setSalvando(true)
    const form = new FormData()
    form.append('nome', nome.trim())
    form.append('especialidades', especialidades)
    form.append('descricao', descricao)
    form.append('ativo', String(ativo))
    if (foto) form.append('foto', foto)
    try {
      if (editando) await adminApi.atualizarProfissional(editando.id, form)
      else await adminApi.criarProfissional(form)
      push('Profissional salvo com sucesso.', 'success')
      setModal(false); carregar()
    } catch (err) { push(getApiErrorMessage(err), 'error') } finally { setSalvando(false) }
  }

  const alternarAtivo = async (p: Profissional) => {
    const form = new FormData()
    form.append('nome', p.nome)
    form.append('ativo', String(!p.ativo))
    try { await adminApi.atualizarProfissional(p.id, form); push(p.ativo ? 'Profissional desativado.' : 'Profissional ativado.', 'success'); carregar() }
    catch (e) { push(getApiErrorMessage(e), 'error') }
  }

  const excluir = async () => {
    if (!excluirId) return
    try { await adminApi.excluirProfissional(excluirId); push('Profissional excluído.', 'success'); setExcluirId(null); carregar() }
    catch (e) { push(getApiErrorMessage(e), 'error') }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <div><h1>Profissionais</h1><p style={{ color: 'var(--muted)' }}>Cadastre a equipe, com foto e especialidades.</p></div>
        <button type="button" className="btn btn-gold" onClick={abrirNovo}>Novo profissional</button>
      </div>
      {loading ? <Loading /> : erro ? <div className="error-box">{erro}</div> : lista.length === 0 ? (
        <EmptyState title="Nenhum profissional cadastrado" description="Cadastre o primeiro profissional da equipe." action={<button type="button" className="btn btn-gold btn-sm" onClick={abrirNovo}>Cadastrar profissional</button>} />
      ) : (
        <div className="grid grid-3">
          {lista.map((p) => (
            <article key={p.id} className="card">
              {p.fotoUrl ? <img className="pro-photo" src={p.fotoUrl} alt={`Foto de ${p.nome}`} loading="lazy" /> : <div className="pro-avatar">{iniciais(p.nome)}</div>}
              <h3 style={{ marginTop: '1rem' }}>{p.nome}</h3>
              <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>{especialidadesTexto(p.especialidades) || '—'}</p>
              {p.descricao && <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>{p.descricao}</p>}
              <p>{p.ativo ? <span className="badge badge-CONFIRMADO">Ativo</span> : <span className="badge badge-CANCELADO">Inativo</span>}</p>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-gold btn-sm" onClick={() => abrirEditar(p)}>Editar</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => alternarAtivo(p)}>{p.ativo ? 'Desativar' : 'Ativar'}</button>
                <button type="button" className="btn btn-danger btn-sm" onClick={() => setExcluirId(p.id)}>Excluir</button>
              </div>
            </article>
          ))}
        </div>
      )}

      {modal && (
        <Modal title={editando ? 'Editar profissional' : 'Novo profissional'} onClose={() => setModal(false)}>
          <form className="form" onSubmit={salvar}>
            <div className="field"><label htmlFor="nome">Nome</label><input id="nome" required value={nome} onChange={(e) => setNome(e.target.value)} /></div>
            <div className="field"><label htmlFor="especialidades">Especialidades (separadas por vírgula)</label><input id="especialidades" value={especialidades} onChange={(e) => setEspecialidades(e.target.value)} placeholder="Corte social, Barba, Degradê" /></div>
            <div className="field"><label htmlFor="descricao">Descrição / jornada</label><textarea id="descricao" rows={3} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Apresentação e jornada do profissional" /></div>
            <div className="field"><label htmlFor="foto">Foto (JPG/PNG)</label><input id="foto" type="file" accept="image/*" onChange={(e) => setFoto(e.target.files?.[0] ?? null)} /></div>
            <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} /> Ativo (visível para agendamento)
            </label>
            <button className="btn btn-gold" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar'}</button>
          </form>
        </Modal>
      )}

      {excluirId !== null && (
        <Modal title="Excluir profissional?" onClose={() => setExcluirId(null)}>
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

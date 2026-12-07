import { useEffect, useState, type FormEvent } from 'react'
import { CalendarDays, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { userApi } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import type { Agendamento } from '../types'
import { formatBRL, formatData, formatDataHora, getApiErrorMessage, statusLabel } from '../utils/format'
import Loading from '../components/Loading'
import EmptyState from '../components/EmptyState'
import Modal from '../components/Modal'

export default function MeuPerfil() {
  const { user, refreshPerfil } = useAuth()
  const { push } = useToast()
  const [agendamentos, setAgendamentos] = useState<Agendamento[]>([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [senhaForm, setSenhaForm] = useState({ senhaAtual: '', novaSenha: '', confirmacaoSenha: '' })
  const [emailForm, setEmailForm] = useState('')
  const [cancelarId, setCancelarId] = useState<string | number | null>(null)
  const [cancelando, setCancelando] = useState(false)

  const carregar = async () => {
    setLoading(true)
    try {
      const lista = await userApi.meusAgendamentos()
      setAgendamentos(Array.isArray(lista) ? lista : [])
    } catch (e) { setErro(getApiErrorMessage(e)) } finally { setLoading(false) }
  }

  useEffect(() => { carregar() }, [])
  useEffect(() => {
    if (user) { setNome(user.nome); setTelefone(user.telefone ?? ''); setEmailForm(user.email) }
  }, [user])

  const proximos = agendamentos.filter((a) => new Date(a.dataHora).getTime() >= Date.now() && a.status !== 'CANCELADO' && a.status !== 'REJEITADO')
    .sort((a, b) => new Date(a.dataHora).getTime() - new Date(b.dataHora).getTime())
  const anteriores = agendamentos.filter((a) => !proximos.includes(a))
    .sort((a, b) => new Date(b.dataHora).getTime() - new Date(a.dataHora).getTime())

  const salvarDados = async (e: FormEvent) => {
    e.preventDefault(); setSalvando(true)
    try {
      await userApi.atualizarPerfil({ nome, telefone })
      await refreshPerfil()
      push('Dados atualizados com sucesso.', 'success')
    } catch (err) { push(getApiErrorMessage(err), 'error') } finally { setSalvando(false) }
  }

  const trocarSenha = async (e: FormEvent) => {
    e.preventDefault()
    if (senhaForm.novaSenha !== senhaForm.confirmacaoSenha) { push('As senhas não conferem.', 'error'); return }
    try {
      await userApi.trocarSenha(senhaForm)
      setSenhaForm({ senhaAtual: '', novaSenha: '', confirmacaoSenha: '' })
      push('Senha alterada com sucesso.', 'success')
    } catch (err) { push(getApiErrorMessage(err), 'error') }
  }

  const trocarEmail = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await userApi.trocarEmail(emailForm.trim())
      push('Solicitação enviada. Confira seu novo e-mail para confirmar a troca.', 'success')
    } catch (err) { push(getApiErrorMessage(err), 'error') }
  }

  const confirmarCancelamento = async () => {
    if (!cancelarId) return
    setCancelando(true)
    try {
      await userApi.cancelarAgendamento(cancelarId)
      push('Agendamento cancelado.', 'success')
      setCancelarId(null)
      carregar()
    } catch (err) { push(getApiErrorMessage(err), 'error') } finally { setCancelando(false) }
  }

  const podeCancelar = (a: Agendamento) => {
    const diffMs = new Date(a.dataHora).getTime() - Date.now()
    return diffMs > 3 * 60 * 60 * 1000
  }

  const renderAgendamento = (a: Agendamento) => (
    <div key={a.id} className="card" style={{ marginBottom: '1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h3 style={{ marginBottom: '0.2rem' }}>{a.servico?.nome ?? 'Serviço'}</h3>
          <p style={{ color: 'var(--muted)', margin: 0 }}>
            {a.profissional?.nome ?? ''} · {formatDataHora(a.dataHora)}
            {a.duracaoMin ? ` · ${a.duracaoMin} min` : ''}{a.preco != null ? ` · ${formatBRL(a.preco)}` : ''}
          </p>
        </div>
        <span className={`badge badge-${a.status}`}>{statusLabel(a.status)}</span>
      </div>
      {a.status === 'PENDENTE' || a.status === 'CONFIRMADO' ? (
        <div style={{ marginTop: '1rem' }}>
          {!podeCancelar(a) && <p style={{ color: '#ffb3b5', fontSize: '0.9rem' }}>Este agendamento está a menos de 3 horas de acontecer e não pode mais ser cancelado por aqui — entre em contato com a barbearia.</p>}
          <button type="button" className="btn btn-danger btn-sm" disabled={!podeCancelar(a)} onClick={() => setCancelarId(a.id)}>
            <X size={15} /> Cancelar agendamento
          </button>
        </div>
      ) : null}
    </div>
  )

  if (loading) return <div className="container"><Loading text="Carregando seu perfil..." /></div>

  return (
    <div className="container" style={{ padding: '3rem 0 4rem' }}>
      <h1>Meu perfil</h1>
      <p style={{ color: 'var(--muted)' }}>Olá, {user?.nome}. Gerencie seus dados e seus agendamentos.</p>
      {erro && <div className="error-box" style={{ marginBottom: '1rem' }}>{erro}</div>}

      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <div>
          <section className="card" style={{ marginBottom: '1.4rem' }}>
            <h2>Seus dados</h2>
            <form className="form" onSubmit={salvarDados}>
              <div className="field"><label htmlFor="nome">Nome</label><input id="nome" value={nome} onChange={(e) => setNome(e.target.value)} required /></div>
              <div className="field"><label htmlFor="telefone">Telefone</label><input id="telefone" value={telefone} onChange={(e) => setTelefone(e.target.value)} /></div>
              <div className="field"><label>E-mail atual</label><input value={user?.email ?? ''} disabled /></div>
              <p style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>Conta criada em {formatData(user?.criadoEm ?? user?.createdAt)}</p>
              <button className="btn btn-gold" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar alterações'}</button>
            </form>
          </section>

          <section className="card" style={{ marginBottom: '1.4rem' }}>
            <h2>Trocar e-mail</h2>
            <form className="form" onSubmit={trocarEmail}>
              <div className="field"><label htmlFor="novoEmail">Novo e-mail</label><input id="novoEmail" type="email" value={emailForm} onChange={(e) => setEmailForm(e.target.value)} required /></div>
              <p className="hint" style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>A troca de e-mail exige confirmação no novo endereço antes de valer.</p>
              <button className="btn btn-outline">Solicitar troca de e-mail</button>
            </form>
          </section>

          <section className="card">
            <h2>Trocar senha</h2>
            <form className="form" onSubmit={trocarSenha}>
              <div className="field"><label htmlFor="senhaAtual">Senha atual</label><input id="senhaAtual" type="password" required value={senhaForm.senhaAtual} onChange={(e) => setSenhaForm((f) => ({ ...f, senhaAtual: e.target.value }))} /></div>
              <div className="field"><label htmlFor="novaSenha">Nova senha</label><input id="novaSenha" type="password" required value={senhaForm.novaSenha} onChange={(e) => setSenhaForm((f) => ({ ...f, novaSenha: e.target.value }))} /></div>
              <div className="field"><label htmlFor="confirmacaoSenha">Confirmar nova senha</label><input id="confirmacaoSenha" type="password" required value={senhaForm.confirmacaoSenha} onChange={(e) => setSenhaForm((f) => ({ ...f, confirmacaoSenha: e.target.value }))} /></div>
              <button className="btn btn-outline">Alterar senha</button>
            </form>
          </section>
        </div>

        <div>
          <h2 style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}><CalendarDays size={22} style={{ color: 'var(--gold)' }} /> Meus agendamentos</h2>
          <h3 style={{ marginTop: '1rem' }}>Próximos</h3>
          {proximos.length === 0 ? <EmptyState title="Nenhum agendamento próximo" description="Você ainda não tem horários marcados." action={<Link className="btn btn-gold btn-sm" to="/agendar">Agendar horário</Link>} /> : proximos.map(renderAgendamento)}
          <h3 style={{ marginTop: '1.5rem' }}>Anteriores</h3>
          {anteriores.length === 0 ? <p style={{ color: 'var(--muted)' }}>Nenhum agendamento anterior.</p> : anteriores.map(renderAgendamento)}
        </div>
      </div>

      {cancelarId !== null && (
        <Modal title="Cancelar agendamento?" onClose={() => setCancelarId(null)}>
          <p>Tem certeza de que deseja cancelar este agendamento? Essa ação não pode ser desfeita.</p>
          <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={() => setCancelarId(null)}>Voltar</button>
            <button type="button" className="btn btn-danger" disabled={cancelando} onClick={confirmarCancelamento}>{cancelando ? 'Cancelando...' : 'Sim, cancelar'}</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

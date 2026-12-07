import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { authApi } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { getApiErrorMessage } from '../utils/format'
import Loading from '../components/Loading'

export default function Setup() {
  const { setup } = useAuth()
  const { push } = useToast()
  const navigate = useNavigate()
  const [checking, setChecking] = useState(true)
  const [setupDone, setSetupDone] = useState(false)
  const [form, setForm] = useState({ nome: '', email: '', telefone: '', senha: '', confirmacaoSenha: '' })
  const [erro, setErro] = useState('')
  const [loading, setLoading] = useState(false)
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))

  useEffect(() => {
    authApi.setupStatus().then((r) => setSetupDone(r.setupDone)).catch(() => setSetupDone(false)).finally(() => setChecking(false))
  }, [])

  if (checking) return <div className="container"><Loading text="Verificando configuração inicial..." /></div>
  if (setupDone) return <Navigate to="/login" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErro('')
    if (form.senha !== form.confirmacaoSenha) { setErro('As senhas não conferem.'); return }
    setLoading(true)
    try {
      await setup({ ...form, email: form.email.trim() })
      push('Administrador criado com sucesso!', 'success')
      navigate('/admin')
    } catch (err) { setErro(getApiErrorMessage(err)) } finally { setLoading(false) }
  }

  return (
    <div className="auth-wrap container">
      <div className="auth-card">
        <h1>Configuração inicial</h1>
        <p className="sub">Crie a primeira conta de administrador da RD DuCorte. Esta página só funciona uma vez.</p>
        {erro && <div className="error-box" style={{ marginBottom: '1rem' }}>{erro}</div>}
        <form className="form" onSubmit={submit}>
          <div className="field"><label htmlFor="nome">Nome completo</label><input id="nome" required value={form.nome} onChange={set('nome')} /></div>
          <div className="field"><label htmlFor="email">E-mail</label><input id="email" type="email" required value={form.email} onChange={set('email')} /></div>
          <div className="field"><label htmlFor="telefone">Telefone</label><input id="telefone" required value={form.telefone} onChange={set('telefone')} /></div>
          <div className="form-row">
            <div className="field"><label htmlFor="senha">Senha</label><input id="senha" type="password" required value={form.senha} onChange={set('senha')} /></div>
            <div className="field"><label htmlFor="confirmacaoSenha">Confirmar senha</label><input id="confirmacaoSenha" type="password" required value={form.confirmacaoSenha} onChange={set('confirmacaoSenha')} /></div>
          </div>
          <button className="btn btn-gold btn-block" disabled={loading}>{loading ? 'Criando administrador...' : 'Criar administrador'}</button>
        </form>
      </div>
    </div>
  )
}

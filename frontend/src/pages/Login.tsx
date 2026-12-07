import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { getApiErrorMessage } from '../utils/format'

export default function Login() {
  const { login } = useAuth()
  const { push } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from || '/'
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErro(''); setLoading(true)
    try {
      const u = await login(email.trim(), senha)
      push(`Bem-vindo de volta, ${u.nome.split(' ')[0]}!`, 'success')
      navigate(u.papel === 'ADMIN' ? '/admin' : from, { replace: true })
    } catch (err) {
      setErro(getApiErrorMessage(err))
    } finally { setLoading(false) }
  }

  return (
    <div className="auth-wrap container">
      <div className="auth-card">
        <h1>Entrar</h1>
        <p className="sub">Acesse sua conta para agendar e acompanhar seus horários.</p>
        {erro && <div className="error-box" style={{ marginBottom: '1rem' }}>{erro}</div>}
        <form className="form" onSubmit={submit}>
          <div className="field">
            <label htmlFor="email">E-mail</label>
            <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" autoComplete="email" />
          </div>
          <div className="field">
            <label htmlFor="senha">Senha</label>
            <input id="senha" type="password" required value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="Sua senha" autoComplete="current-password" />
          </div>
          <button className="btn btn-gold btn-block" disabled={loading}>{loading ? 'Entrando...' : 'Entrar'}</button>
        </form>
        <p style={{ textAlign: 'center', marginTop: '1.2rem', fontSize: '0.93rem' }}>
          <Link className="link-gold" to="/recuperar-senha">Esqueci minha senha</Link>
        </p>
        <p style={{ textAlign: 'center', fontSize: '0.93rem' }}>
          Ainda não tem conta? <Link className="link-gold" to="/cadastro">Criar conta</Link>
        </p>
      </div>
    </div>
  )
}

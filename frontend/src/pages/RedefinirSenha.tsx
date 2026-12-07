import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { authApi } from '../services/api'
import { useToast } from '../contexts/ToastContext'
import { getApiErrorMessage } from '../utils/format'

export default function RedefinirSenha() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const navigate = useNavigate()
  const { push } = useToast()
  const [form, setForm] = useState({ novaSenha: '', confirmacaoSenha: '' })
  const [erro, setErro] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErro('')
    if (!token) { setErro('Link inválido ou expirado. Solicite uma nova redefinição de senha.'); return }
    if (form.novaSenha !== form.confirmacaoSenha) { setErro('As senhas não conferem.'); return }
    if (form.novaSenha.length < 6) { setErro('A senha deve ter ao menos 6 caracteres.'); return }
    setLoading(true)
    try {
      await authApi.redefinirSenha({ token, novaSenha: form.novaSenha, confirmacaoSenha: form.confirmacaoSenha })
      push('Senha redefinida com sucesso. Faça login.', 'success')
      navigate('/login')
    } catch (err) { setErro(getApiErrorMessage(err)) } finally { setLoading(false) }
  }

  return (
    <div className="auth-wrap container">
      <div className="auth-card">
        <h1>Redefinir senha</h1>
        <p className="sub">Escolha uma nova senha para a sua conta.</p>
        {!token && <div className="error-box" style={{ marginBottom: '1rem' }}>Link inválido ou expirado. Solicite uma nova redefinição em <Link className="link-gold" to="/recuperar-senha">Recuperar senha</Link>.</div>}
        {erro && <div className="error-box" style={{ marginBottom: '1rem' }}>{erro}</div>}
        <form className="form" onSubmit={submit}>
          <div className="field"><label htmlFor="novaSenha">Nova senha</label><input id="novaSenha" type="password" required value={form.novaSenha} onChange={(e) => setForm((f) => ({ ...f, novaSenha: e.target.value }))} autoComplete="new-password" /></div>
          <div className="field"><label htmlFor="confirmacaoSenha">Confirmar nova senha</label><input id="confirmacaoSenha" type="password" required value={form.confirmacaoSenha} onChange={(e) => setForm((f) => ({ ...f, confirmacaoSenha: e.target.value }))} autoComplete="new-password" /></div>
          <button className="btn btn-gold btn-block" disabled={loading || !token}>{loading ? 'Redefinindo...' : 'Redefinir senha'}</button>
        </form>
      </div>
    </div>
  )
}

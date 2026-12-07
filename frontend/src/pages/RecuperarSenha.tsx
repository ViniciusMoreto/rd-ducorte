import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { authApi } from '../services/api'
import { getApiErrorMessage } from '../utils/format'

export default function RecuperarSenha() {
  const [email, setEmail] = useState('')
  const [enviado, setEnviado] = useState(false)
  const [erro, setErro] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErro(''); setLoading(true)
    try {
      await authApi.recuperarSenha(email.trim())
      setEnviado(true)
    } catch (err) { setErro(getApiErrorMessage(err)) } finally { setLoading(false) }
  }

  return (
    <div className="auth-wrap container">
      <div className="auth-card">
        <h1>Recuperar senha</h1>
        {enviado ? (
          <>
            <div className="success-box">Se existir uma conta com este e-mail, você receberá as instruções para redefinir a senha.</div>
            <p style={{ textAlign: 'center', marginTop: '1.2rem' }}><Link className="link-gold" to="/login">Voltar para o login</Link></p>
          </>
        ) : (
          <>
            <p className="sub">Informe seu e-mail e enviaremos o link de redefinição.</p>
            {erro && <div className="error-box" style={{ marginBottom: '1rem' }}>{erro}</div>}
            <form className="form" onSubmit={submit}>
              <div className="field"><label htmlFor="email">E-mail</label><input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" /></div>
              <button className="btn btn-gold btn-block" disabled={loading}>{loading ? 'Enviando...' : 'Enviar link de redefinição'}</button>
            </form>
            <p style={{ textAlign: 'center', marginTop: '1.2rem', fontSize: '0.93rem' }}><Link className="link-gold" to="/login">Voltar para o login</Link></p>
          </>
        )}
      </div>
    </div>
  )
}

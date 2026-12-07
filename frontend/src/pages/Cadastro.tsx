import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { getApiErrorMessage } from '../utils/format'

export default function Cadastro() {
  const { cadastro } = useAuth()
  const { push } = useToast()
  const navigate = useNavigate()
  const [form, setForm] = useState({ nome: '', email: '', telefone: '', senha: '', confirmacaoSenha: '' })
  const [erro, setErro] = useState('')
  const [loading, setLoading] = useState(false)
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErro('')
    if (form.senha !== form.confirmacaoSenha) { setErro('As senhas não conferem.'); return }
    if (form.senha.length < 6) { setErro('A senha deve ter ao menos 6 caracteres.'); return }
    setLoading(true)
    try {
      const u = await cadastro({ ...form, email: form.email.trim() })
      push(`Conta criada. Bem-vindo(a), ${u.nome.split(' ')[0]}!`, 'success')
      navigate(u.papel === 'ADMIN' ? '/admin' : '/agendar')
    } catch (err) { setErro(getApiErrorMessage(err)) } finally { setLoading(false) }
  }

  return (
    <div className="auth-wrap container">
      <div className="auth-card">
        <h1>Criar conta</h1>
        <p className="sub">Crie sua conta para agendar horários na RD DuCorte.</p>
        {erro && <div className="error-box" style={{ marginBottom: '1rem' }}>{erro}</div>}
        <form className="form" onSubmit={submit}>
          <div className="field"><label htmlFor="nome">Nome completo</label><input id="nome" required value={form.nome} onChange={set('nome')} placeholder="Seu nome" autoComplete="name" /></div>
          <div className="field"><label htmlFor="email">E-mail</label><input id="email" type="email" required value={form.email} onChange={set('email')} placeholder="voce@email.com" autoComplete="email" /></div>
          <div className="field"><label htmlFor="telefone">Telefone / WhatsApp</label><input id="telefone" required value={form.telefone} onChange={set('telefone')} placeholder="(19) 99999-9999" autoComplete="tel" /></div>
          <div className="form-row">
            <div className="field"><label htmlFor="senha">Senha</label><input id="senha" type="password" required value={form.senha} onChange={set('senha')} placeholder="Mín. 6 caracteres" autoComplete="new-password" /></div>
            <div className="field"><label htmlFor="confirmacaoSenha">Confirmar senha</label><input id="confirmacaoSenha" type="password" required value={form.confirmacaoSenha} onChange={set('confirmacaoSenha')} placeholder="Repita a senha" autoComplete="new-password" /></div>
          </div>
          <button className="btn btn-gold btn-block" disabled={loading}>{loading ? 'Criando conta...' : 'Criar conta'}</button>
        </form>
        <p style={{ textAlign: 'center', marginTop: '1.2rem', fontSize: '0.93rem' }}>Já tem conta? <Link className="link-gold" to="/login">Entrar</Link></p>
      </div>
    </div>
  )
}

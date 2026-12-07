import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { authApi } from '../services/api'
import { getApiErrorMessage } from '../utils/format'
import Loading from '../components/Loading'

// Página aberta pelo link enviado no e-mail de troca de e-mail:
// GET /api/auth/confirmar-email?token=...
export default function ConfirmarEmail() {
  const [params] = useSearchParams()
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'erro'>('carregando')
  const [mensagem, setMensagem] = useState('')

  useEffect(() => {
    const token = params.get('token')
    if (!token) {
      setEstado('erro')
      setMensagem('Link inválido: token não informado.')
      return
    }
    authApi
      .confirmarEmail(token)
      .then((r) => {
        setEstado('ok')
        setMensagem(r.mensagem ?? 'E-mail confirmado com sucesso.')
      })
      .catch((e) => {
        setEstado('erro')
        setMensagem(getApiErrorMessage(e))
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="container" style={{ padding: '4rem 0', textAlign: 'center', maxWidth: 560 }}>
      <h1>Confirmação de e-mail</h1>
      {estado === 'carregando' ? (
        <Loading text="Confirmando seu novo e-mail..." />
      ) : estado === 'ok' ? (
        <>
          <p style={{ color: 'var(--muted)' }}>{mensagem}</p>
          <Link className="btn btn-gold" to="/meu-perfil">Ir para minha conta</Link>
        </>
      ) : (
        <>
          <div className="error-box" style={{ marginBottom: '1rem' }}>{mensagem}</div>
          <p style={{ color: 'var(--muted)' }}>O link pode ter expirado. Solicite a troca de e-mail novamente em Minha conta.</p>
          <Link className="btn btn-gold" to="/login">Fazer login</Link>
        </>
      )}
    </div>
  )
}

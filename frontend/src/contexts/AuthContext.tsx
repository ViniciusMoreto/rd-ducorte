import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { authApi, getToken, setToken, userApi } from '../services/api'
import type { Usuario } from '../types'

interface AuthCtx {
  user: Usuario | null
  token: string | null
  loading: boolean
  login: (email: string, senha: string) => Promise<Usuario>
  cadastro: (data: { nome: string; email: string; telefone: string; senha: string; confirmacaoSenha: string }) => Promise<Usuario>
  setup: (data: { nome: string; email: string; telefone: string; senha: string; confirmacaoSenha: string }) => Promise<Usuario>
  logout: () => void
  refreshPerfil: () => Promise<void>
  isAdmin: boolean
}

const Ctx = createContext<AuthCtx | null>(null)

export function useAuth(): AuthCtx {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider')
  return ctx
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Usuario | null>(null)
  const [token, setTokenState] = useState<string | null>(() => getToken())
  const [loading, setLoading] = useState(true)

  const refreshPerfil = useCallback(async () => {
    if (!getToken()) { setUser(null); return }
    try {
      const perfil = await userApi.meuPerfil()
      setUser(perfil)
    } catch {
      setToken(null)
      setTokenState(null)
      setUser(null)
    }
  }, [])

  useEffect(() => {
    refreshPerfil().finally(() => setLoading(false))
  }, [refreshPerfil])

  const saveAuth = (t: string, u: Usuario) => {
    setToken(t)
    setTokenState(t)
    setUser(u)
  }

  const login = useCallback(async (email: string, senha: string) => {
    const res = await authApi.login({ email, senha })
    saveAuth(res.token, res.usuario)
    return res.usuario
  }, [])

  const cadastro = useCallback(async (data: { nome: string; email: string; telefone: string; senha: string; confirmacaoSenha: string }) => {
    const res = await authApi.cadastro(data)
    saveAuth(res.token, res.usuario)
    return res.usuario
  }, [])

  const setup = useCallback(async (data: { nome: string; email: string; telefone: string; senha: string; confirmacaoSenha: string }) => {
    const res = await authApi.setup(data)
    if (res.token && res.usuario) saveAuth(res.token, res.usuario)
    return res.usuario
  }, [])

  const logout = useCallback(() => {
    setToken(null)
    setTokenState(null)
    setUser(null)
  }, [])

  const value = useMemo<AuthCtx>(() => ({
    user, token, loading, login, cadastro, setup, logout, refreshPerfil,
    isAdmin: user?.papel === 'ADMIN',
  }), [user, token, loading, login, cadastro, setup, logout, refreshPerfil])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

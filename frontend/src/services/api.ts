import axios from 'axios'
import type {
  Agendamento,
  AuthResponse,
  Bloqueio,
  Cliente,
  Configuracoes,
  DashboardData,
  DisponibilidadeResponse,
  HorarioExpediente,
  Pausa,
  Profissional,
  Servico,
  Usuario,
} from '../types'

const baseURL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '') || '/api'

export const api = axios.create({ baseURL })

const TOKEN_KEY = 'rd_ducorte_token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}
export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err?.response?.status === 401) {
      setToken(null)
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  },
)

// ---- Normalização (contrato backend real) ----
// O backend (Prisma) guarda preço em CENTAVOS (precoCentavos) e o enum de
// status em inglês (PENDING/CONFIRMED/REJECTED/CANCELLED), e devolve as
// relações com os nomes em inglês (user/professional/service). O frontend
// trabalha com preço em reais, status em português e relações em português
// (cliente/profissional/servico). A conversão vive aqui, na borda da API,
// para que as telas nunca precisem conhecer o formato do banco.
const STATUS_EN_TO_PT: Record<string, string> = {
  PENDING: 'PENDENTE', CONFIRMED: 'CONFIRMADO', REJECTED: 'REJEITADO', CANCELLED: 'CANCELADO',
}
const STATUS_PT_TO_EN: Record<string, string> = {
  PENDENTE: 'PENDING', CONFIRMADO: 'CONFIRMED', REJEITADO: 'REJECTED', CANCELADO: 'CANCELLED',
}

function normalizeServico(s: Servico): Servico {
  const preco = typeof s.preco === 'number' ? s.preco : typeof s.precoCentavos === 'number' ? s.precoCentavos / 100 : 0
  return { ...s, preco }
}

function normalizeAgendamento(a: Agendamento & Record<string, any>): Agendamento {
  const statusPt = STATUS_EN_TO_PT[String(a.status)] ?? String(a.status)
  const preco =
    typeof a.preco === 'number'
      ? a.preco
      : typeof a.precoCentavos === 'number'
        ? a.precoCentavos / 100
        : a.service?.precoCentavos != null
          ? a.service.precoCentavos / 100
          : a.servico?.preco
  // Relações chegam em inglês (user/professional/service); o frontend usa
  // cliente/profissional/servico. O nome do serviço usa o snapshot
  // (nomeServicoSnapshot), que não muda se o serviço for renomeado depois.
  const nomeServico = a.service?.nome ?? a.servico?.nome ?? (typeof a.nomeServicoSnapshot === 'string' ? a.nomeServicoSnapshot : undefined)
  const cliente = a.user ?? a.cliente ?? a.usuario
  const profissional = a.professional ?? a.profissional
  const servico = nomeServico
    ? { ...(a.service ?? a.servico ?? {}), nome: nomeServico, preco }
    : (a.service ?? a.servico)
  return {
    ...a,
    status: statusPt,
    preco,
    cliente,
    usuario: cliente,
    profissional,
    servico,
  }
}

function normalizeCliente(c: Cliente & Record<string, any>): Cliente {
  return {
    ...c,
    totalAgendamentos: c.totalAgendamentos ?? c._count?.agendamentos,
    agendamentos: c.agendamentos ? normalizeLista(c.agendamentos, normalizeAgendamento) : c.agendamentos,
  }
}

/** Bloqueio do backend: inicio/fim em ISO (UTC) -> data local (AAAA-MM-DD, SP). */
function normalizeBloqueio(b: Bloqueio & Record<string, any>): Bloqueio {
  const inicio: string | undefined = b.inicio
  const fim: string | undefined = b.fim
  const dataLocal = inicio
    ? new Date(inicio).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
    : b.data
  return { ...b, data: dataLocal, dataInicio: inicio ?? b.dataInicio, dataFim: fim ?? b.dataFim }
}

function normalizeLista<T>(lista: unknown, fn: (x: any) => T): T[] {
  if (Array.isArray(lista)) return lista.map(fn)
  // Alguns backends devolvem { dados: [...] } / { items: [...] }
  const obj = lista as { dados?: unknown; items?: unknown; data?: unknown } | null
  const arr = obj?.dados ?? obj?.items ?? obj?.data
  return Array.isArray(arr) ? arr.map(fn) : []
}

// ---- Auth ----
// O backend espera `confirmarSenha` (não `confirmacaoSenha`); a conversão é
// feita aqui para que os formulários possam manter o nome do campo em PT.
export const authApi = {
  setupStatus: () => api.get<{ setupDone: boolean }>('/api/auth/setup-status').then((r) => r.data),
  setup: (data: { nome: string; email: string; telefone: string; senha: string; confirmacaoSenha: string }) =>
    api.post<AuthResponse>('/api/auth/setup', { ...data, confirmarSenha: data.confirmacaoSenha }).then((r) => r.data),
  cadastro: (data: { nome: string; email: string; telefone: string; senha: string; confirmacaoSenha: string }) =>
    api.post<AuthResponse>('/api/auth/cadastro', { ...data, confirmarSenha: data.confirmacaoSenha }).then((r) => r.data),
  login: (data: { email: string; senha: string }) =>
    api.post<AuthResponse>('/api/auth/login', data).then((r) => r.data),
  recuperarSenha: (email: string) =>
    api.post<{ message?: string; mensagem?: string; emailConfigurado?: boolean }>('/api/auth/recuperar-senha', { email }).then((r) => r.data),
  redefinirSenha: (data: { token: string; novaSenha: string; confirmacaoSenha: string }) =>
    api.post('/api/auth/redefinir-senha', { token: data.token, novaSenha: data.novaSenha, confirmarSenha: data.confirmacaoSenha }).then((r) => r.data),
  confirmarEmail: (token: string) =>
    api.get<{ mensagem?: string; usuario?: Usuario }>('/api/auth/confirmar-email', { params: { token } }).then((r) => r.data),
  health: () => api.get<{ status: string }>('/api/health').then((r) => r.data),
}

// ---- Público ----
export const publicApi = {
  servicos: () => api.get<Servico[]>('/api/services').then((r) => normalizeLista(r.data, normalizeServico)),
  profissionais: () => api.get<Profissional[]>('/api/professionals').then((r) => r.data),
  disponibilidade: (params: { professionalId: string | number; serviceId: string | number; data: string }) =>
    api.get<DisponibilidadeResponse>('/api/schedules/disponibilidade', { params }).then((r) => r.data),
  horarios: () => api.get<HorarioExpediente[]>('/api/schedules/horarios-publicos').then((r) => r.data),
  configuracoes: () =>
    api
      .get<Configuracoes>('/api/configuracoes')
      .then((r) => r.data)
      .catch(() => null),
}

// ---- Usuário autenticado ----
export const userApi = {
  meuPerfil: () => api.get<Usuario>('/api/users/meu-perfil').then((r) => r.data),
  atualizarPerfil: (data: { nome: string; telefone: string }) =>
    api.patch<Usuario>('/api/users/meu-perfil', data).then((r) => r.data),
  trocarSenha: (data: { senhaAtual: string; novaSenha: string; confirmacaoSenha: string }) =>
    api.patch('/api/users/meu-perfil/senha', { senhaAtual: data.senhaAtual, novaSenha: data.novaSenha, confirmarSenha: data.confirmacaoSenha }).then((r) => r.data),
  trocarEmail: (novoEmail: string) =>
    api.post('/api/users/meu-perfil/trocar-email', { novoEmail }).then((r) => r.data),
  meusAgendamentos: () => api.get<Agendamento[]>('/api/appointments').then((r) => normalizeLista(r.data, normalizeAgendamento)),
  criarAgendamento: (data: { professionalId: string | number; serviceId: string | number; data: string; hora: string }) =>
    api.post<Agendamento>('/api/appointments', data).then((r) => normalizeAgendamento(r.data)),
  cancelarAgendamento: (id: string | number) => api.patch(`/api/appointments/${id}/cancelar`).then((r) => normalizeAgendamento(r.data)),
}

// ---- Admin ----
export const adminApi = {
  dashboard: (inicio?: string, fim?: string) =>
    api.get('/api/admin/dashboard', { params: { inicio, fim } }).then((r) => {
      // Backend: { periodo, totais: { clientes, profissionais, servicos,
      // agendamentosHoje }, porStatus: { PENDING, CONFIRMED, REJECTED,
      // CANCELLED }, receitaEstimadaCentavos, proximosAgendamentos,
      // servicosMaisSolicitados: [{ serviceId, nome, total }] }.
      // Frontend (DashboardData): campos planos + receita em reais.
      const d = r.data as Record<string, any>
      const totais = d.totais ?? {}
      const porStatus = d.porStatus ?? {}
      const out: DashboardData = {
        totalClientes: totais.clientes ?? d.totalClientes ?? 0,
        agendamentosHoje: totais.agendamentosHoje ?? d.agendamentosHoje ?? 0,
        pendentes: porStatus.PENDING ?? d.pendentes ?? 0,
        confirmados: porStatus.CONFIRMED ?? d.confirmados ?? 0,
        cancelados: porStatus.CANCELLED ?? d.cancelados ?? 0,
        rejeitados: porStatus.REJECTED ?? 0,
        receitaEstimada:
          typeof d.receitaEstimadaCentavos === 'number' ? d.receitaEstimadaCentavos / 100 : (d.receitaEstimada ?? 0),
        proximosAtendimentos: normalizeLista(d.proximosAgendamentos ?? d.proximosAtendimentos, normalizeAgendamento),
        servicosMaisSolicitados: (d.servicosMaisSolicitados ?? []).map((t: Record<string, any>) => ({
          nome: t.nome,
          total: t.total ?? t.quantidade ?? 0,
        })),
      }
      return out
    }),
  agendamentos: (params?: { data?: string; professionalId?: string | number; status?: string; busca?: string }) =>
    api.get<Agendamento[]>('/api/admin/agendamentos', {
      params: {
        ...params,
        // O backend só aceita o enum em inglês.
        status: params?.status ? (STATUS_PT_TO_EN[params.status] ?? params.status) : undefined,
      },
    }).then((r) => normalizeLista(r.data, normalizeAgendamento)),
  atualizarAgendamento: (id: string | number, data: { status: string }) =>
    api.patch<Agendamento>(`/api/admin/agendamentos/${id}`, {
      status: STATUS_PT_TO_EN[data.status] ?? data.status,
    }).then((r) => normalizeAgendamento(r.data)),
  clientes: (busca?: string) =>
    api.get<Cliente[]>('/api/admin/clientes', { params: busca ? { busca } : {} }).then((r) => normalizeLista(r.data, normalizeCliente)),
  cliente: (id: string | number) => api.get<Cliente>(`/api/admin/clientes/${id}`).then((r) => normalizeCliente(r.data)),
  excluirCliente: (id: string | number) => api.delete(`/api/admin/clientes/${id}`).then((r) => r.data),

  listarServicos: () => api.get<Servico[]>('/api/admin/servicos').then((r) => normalizeLista(r.data, normalizeServico)),
  criarServico: (data: Omit<Servico, 'id'>) => api.post<Servico>('/api/admin/servicos', data).then((r) => normalizeServico(r.data)),
  atualizarServico: (id: string | number, data: Partial<Servico>) =>
    api.patch<Servico>(`/api/admin/servicos/${id}`, data).then((r) => normalizeServico(r.data)),
  excluirServico: (id: string | number) => api.delete(`/api/admin/servicos/${id}`).then((r) => r.data),

  listarProfissionais: () => api.get<Profissional[]>('/api/admin/profissionais').then((r) => r.data),
  criarProfissional: (form: FormData) =>
    api.post<Profissional>('/api/admin/profissionais', form, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  atualizarProfissional: (id: string | number, form: FormData) =>
    api.patch<Profissional>(`/api/admin/profissionais/${id}`, form, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  excluirProfissional: (id: string | number) => api.delete(`/api/admin/profissionais/${id}`).then((r) => r.data),

  // Horários/pausas/bloqueios vivem em /api/schedules (admin), não em /api/admin.
  listarHorarios: () => api.get<HorarioExpediente[]>('/api/schedules/horarios').then((r) => r.data),
  atualizarHorario: (id: string | number, data: Partial<HorarioExpediente>) =>
    api.patch<HorarioExpediente>(`/api/schedules/horarios/${id}`, data).then((r) => r.data),
  criarHorario: (data: Partial<HorarioExpediente>) =>
    api.post<HorarioExpediente>('/api/schedules/horarios', data).then((r) => r.data),
  listarPausas: () => api.get<Pausa[]>('/api/schedules/pausas').then((r) => r.data),
  criarPausa: (data: Partial<Pausa>) =>
    api.post<Pausa>('/api/schedules/pausas', data).then((r) => r.data),
  excluirPausa: (id: string | number) => api.delete(`/api/schedules/pausas/${id}`).then((r) => r.data),
  listarBloqueios: () =>
    api.get<Bloqueio[]>('/api/schedules/bloqueios').then((r) => normalizeLista(r.data, normalizeBloqueio)),
  criarBloqueio: (data: { data: string; motivo?: string } | { inicio: string; fim: string; motivo?: string }) => {
    // A tela envia só o dia (AAAA-MM-DD); o backend espera inicio/fim ISO.
    // O bloqueio cobre o dia inteiro no horário de São Paulo (UTC-3).
    if ('data' in data) {
      const [y, m, d] = data.data.split('-').map(Number)
      const inicio = new Date(Date.UTC(y, m - 1, d, 3, 0, 0)).toISOString()
      const fim = new Date(Date.UTC(y, m - 1, d + 1, 3, 0, 0)).toISOString()
      return api.post<Bloqueio>('/api/schedules/bloqueios', { inicio, fim, motivo: data.motivo ?? null }).then((r) => normalizeBloqueio(r.data))
    }
    return api.post<Bloqueio>('/api/schedules/bloqueios', data).then((r) => normalizeBloqueio(r.data))
  },
  excluirBloqueio: (id: string | number) => api.delete(`/api/schedules/bloqueios/${id}`).then((r) => r.data),

  configuracoes: () => api.get<Configuracoes>('/api/admin/configuracoes').then((r) => r.data),
  atualizarConfiguracoes: (data: Partial<Configuracoes>) =>
    api.patch<Configuracoes>('/api/admin/configuracoes', data).then((r) => r.data),
}

export type Papel = 'ADMIN' | 'CLIENTE'

export interface Usuario {
  id: string | number
  nome: string
  email: string
  telefone?: string | null
  papel: Papel
  criadoEm?: string
  createdAt?: string
}

export interface AuthResponse {
  token: string
  usuario: Usuario
}

export interface Servico {
  id: string | number
  nome: string
  descricao?: string | null
  preco: number
  precoCentavos?: number
  duracaoMin: number
  ativo: boolean
}

export interface Profissional {
  id: string | number
  nome: string
  especialidades?: string[] | string | null
  descricao?: string | null
  fotoUrl?: string | null
  ativo: boolean
}

export interface HorarioExpediente {
  id?: string | number
  diaSemana: number // 0=Domingo ... 6=Sábado
  abertura?: string | null
  fechamento?: string | null
  ativo: boolean
  intervalos?: Intervalo[]
}

export interface Intervalo {
  id?: string | number
  inicio: string
  fim: string
}

export interface Bloqueio {
  id?: string | number
  data?: string
  dataInicio?: string
  dataFim?: string
  inicio?: string
  fim?: string
  motivo?: string | null
  professionalId?: string | number | null
}

export interface Pausa {
  id?: string | number
  professionalId?: string | number | null
  diaSemana?: number | null
  data?: string | null
  inicio: string
  fim: string
  descricao?: string | null
  ativo: boolean
}

export type StatusAgendamento =
  | 'PENDENTE'
  | 'CONFIRMADO'
  | 'CANCELADO'
  | 'REJEITADO'
// Nota: não existe status "CONCLUIDO" no backend (enum PENDING/CONFIRMED/
// REJECTED/CANCELLED); um atendimento confirmado permanece CONFIRMADO.

export interface Agendamento {
  id: string | number
  servico?: { nome: string; preco?: number; duracaoMin?: number }
  profissional?: { nome: string }
  serviceId?: string | number
  professionalId?: string | number
  dataHora: string
  duracaoMin?: number
  preco?: number
  precoCentavos?: number
  nomeServicoSnapshot?: string
  status: StatusAgendamento | string
  cliente?: { nome: string; email?: string; telefone?: string }
  usuario?: { nome: string; email?: string; telefone?: string }
  criadoEm?: string
}

export interface Cliente {
  id: string | number
  nome: string
  email: string
  telefone?: string | null
  papel?: Papel
  criadoEm?: string
  createdAt?: string
  agendamentos?: Agendamento[]
  totalAgendamentos?: number
}

export interface Configuracoes {
  id?: string | number
  nomeBarbearia?: string | null
  nomeClinica?: string | null
  endereco?: string | null
  whatsapp?: string | null
  telefone?: string | null
  instagram?: string | null
  googleMapsUrl?: string | null
  [key: string]: unknown
}

export interface DashboardData {
  totalClientes?: number
  agendamentosHoje?: number
  pendentes?: number
  confirmados?: number
  cancelados?: number
  rejeitados?: number
  receitaEstimada?: number
  proximosAtendimentos?: Agendamento[]
  servicosMaisSolicitados?: { nome: string; total: number; quantidade?: number }[]
  [key: string]: unknown
}

export interface DisponibilidadeResponse {
  data?: string
  duracaoMin?: number
  slots: string[]
  fechado?: boolean
}

export function formatBRL(valor: number | string | null | undefined): string {
  const n = typeof valor === 'string' ? Number(valor) : (valor ?? 0)
  if (Number.isNaN(n)) return 'R$ 0,00'
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function formatDataHora(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function formatData(iso: string | null | undefined): string {
  if (!iso) return '—'
  // Aceita AAAA-MM-DD sem deslocar o fuso
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split('-').map(Number)
    return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
  }
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
}

export function formatDataLonga(iso: string | null | undefined): string {
  if (!iso) return '—'
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split('-').map(Number)
    return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })
  }
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })
}

export function formatHora(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })
}

export function statusLabel(status: string): string {
  const map: Record<string, string> = {
    PENDENTE: 'Pendente', PENDING: 'Pendente',
    CONFIRMADO: 'Confirmado', CONFIRMED: 'Confirmado',
    CANCELADO: 'Cancelado', CANCELLED: 'Cancelado',
    CONCLUIDO: 'Concluído', COMPLETED: 'Concluído',
    REJEITADO: 'Rejeitado', REJECTED: 'Rejeitado',
  }
  return map[status] ?? status
}

export function diaSemanaLabel(dia: number): string {
  return ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'][dia] ?? `Dia ${dia}`
}

export function especialidadesTexto(e: string[] | string | null | undefined): string {
  if (!e) return ''
  return Array.isArray(e) ? e.join(', ') : e
}

export function especialidadesLista(e: string[] | string | null | undefined): string[] {
  if (!e) return []
  if (Array.isArray(e)) return e
  return e.split(',').map((s) => s.trim()).filter(Boolean)
}

export function iniciais(nome: string): string {
  return nome
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
}

export function hojeISO(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function whatsappLink(numero: string | null | undefined): string | null {
  if (!numero) return null
  const digits = numero.replace(/\D/g, '')
  if (!digits) return null
  return `https://wa.me/${digits}`
}

export function getApiErrorMessage(err: unknown): string {
  if (err && typeof err === 'object') {
    const e = err as { response?: { data?: { message?: string; erro?: string; error?: string } }; message?: string }
    const msg = e.response?.data?.message ?? e.response?.data?.erro ?? e.response?.data?.error
    if (msg) return msg
    if (e.message && !e.message.startsWith('Network')) return e.message
  }
  return 'Ocorreu um erro. Tente novamente.'
}

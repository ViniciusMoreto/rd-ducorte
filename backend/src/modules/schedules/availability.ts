// Lógica de disponibilidade — PURA e testável (sem acesso a banco ou data atual).
// Tudo em minutos do dia (0–1439), na hora local de São Paulo.
// Um slot é válido quando:
//  - começa dentro da jornada e termina antes do fechamento;
//  - o serviço cabe inteiro antes de qualquer pausa/bloqueio/agendamento
//    (ex.: Navalhado, 45 min, às 09:00 ocupa 09:00–09:45 e bloqueia 09:15 e 09:30);
//  - não está no passado (quando `agoraMin` é informado, para o dia de hoje).
// Slots de 15 em 15 minutos.

export interface Intervalo {
  inicioMin: number; // inclusive
  fimMin: number; // exclusive
}

export interface CalcularSlotsInput {
  /** Jornada do dia; null = barbearia fechada nesse dia (sem slots). */
  jornada: Intervalo | null;
  /** Pausas fixas do dia (ex.: almoço 12:30–13:30). */
  pausas: Intervalo[];
  /** Bloqueios pontuais (folga, feriado) recortados para o dia. */
  bloqueios: Intervalo[];
  /** Agendamentos existentes (PENDING/CONFIRMED) com início e fim. */
  agendamentos: Intervalo[];
  /** Duração do serviço em minutos. */
  duracaoMin: number;
  /** Minutos atuais (só para o dia de hoje); null = sem filtro de passado. */
  agoraMin?: number | null;
}

export const PASSO_SLOT_MIN = 15;

/** "HH:MM" a partir de minutos do dia. */
export function minutosParaHora(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Dois intervalos [a, b) e [c, d) se sobrepõem? */
export function intervalosSobrepoem(a: Intervalo, b: Intervalo): boolean {
  return a.inicioMin < b.fimMin && b.inicioMin < a.fimMin;
}

/** Retorna os horários de início ("HH:MM") disponíveis no dia. */
export function calcularSlots(input: CalcularSlotsInput): string[] {
  const { jornada, pausas, bloqueios, agendamentos, duracaoMin } = input;
  if (!jornada) return [];
  if (duracaoMin <= 0) return [];

  const ocupados: Intervalo[] = [...pausas, ...bloqueios, ...agendamentos];
  const slots: string[] = [];

  for (
    let inicio = jornada.inicioMin;
    inicio + duracaoMin <= jornada.fimMin;
    inicio += PASSO_SLOT_MIN
  ) {
    // Sem passado: o slot precisa começar depois de agora.
    if (input.agoraMin != null && inicio <= input.agoraMin) continue;
    const candidato: Intervalo = { inicioMin: inicio, fimMin: inicio + duracaoMin };
    if (ocupados.some((o) => intervalosSobrepoem(candidato, o))) continue;
    slots.push(minutosParaHora(inicio));
  }
  return slots;
}

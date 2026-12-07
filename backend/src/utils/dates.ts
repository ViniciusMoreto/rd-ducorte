// Utilidades de data/hora no fuso America/Sao_Paulo.
// O banco guarda DateTime em UTC; a disponibilidade é calculada em hora local
// de São Paulo (a barbearia fica em Piracicaba/SP). Não usamos libs externas:
// o offset é obtido via Intl.DateTimeFormat, que conhece o histórico de DST.

export const TIMEZONE = "America/Sao_Paulo";

/** "HH:MM" -> minutos desde 00:00. Lança erro se o formato for inválido. */
export function hhmmToMinutes(hhmm: string): number {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!m) throw new Error(`Horário inválido: "${hhmm}" (esperado HH:MM).`);
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Minutos desde 00:00 -> "HH:MM". */
export function minutesToHhmm(min: number): string {
  const h = Math.floor(min / 60);
  const mm = min % 60;
  return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

/** Partes de uma data em São Paulo (ano, mês, dia, dia da semana, hora, minuto). */
export function saoPauloParts(date: Date): {
  year: number;
  month: number; // 1-12
  day: number;
  weekday: number; // 0 = domingo ... 6 = sábado
  hour: number;
  minute: number;
} {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(
    fmt.formatToParts(date).map((p) => [p.type, p.value]),
  );
  const weekdayMap: Record<string, number> = {
    Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
  };
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    weekday: weekdayMap[parts.weekday],
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

/** Offset de São Paulo em relação a UTC, em minutos, para um instante dado. */
export function saoPauloOffsetMinutes(date: Date): number {
  // Diferença entre o instante "como se fosse UTC" nas partes locais e o instante real.
  const p = saoPauloParts(date);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return Math.round((asUtc - date.getTime()) / 60000);
}

/**
 * Converte uma data local (AAAA-MM-DD) + hora "HH:MM" de São Paulo para Date (UTC).
 * Ex.: localDateToUtc("2026-12-09", "09:00") = 2026-12-09T12:00:00Z.
 */
export function localDateToUtc(data: string, hhmm: string): Date {
  const [y, mo, d] = data.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  // Primeira aproximação: trata a hora local como UTC e corrige pelo offset.
  const guess = new Date(Date.UTC(y, mo - 1, d, h, mi));
  const offset = saoPauloOffsetMinutes(guess);
  return new Date(guess.getTime() - offset * 60000);
}

/** Início e fim (UTC) do dia local AAAA-MM-DD em São Paulo. */
export function localDayBoundsUtc(data: string): { inicio: Date; fim: Date } {
  return {
    inicio: localDateToUtc(data, "00:00"),
    // 24:00 do mesmo dia = 00:00 do dia seguinte.
    fim: localDateToUtc(data, "00:00"),
  };
}

/** Fim do dia local: 00:00 do dia seguinte em São Paulo, em UTC. */
export function localDayEndUtc(data: string): Date {
  const [y, mo, d] = data.split("-").map(Number);
  const next = new Date(Date.UTC(y, mo - 1, d + 1, 0, 0));
  const iso = next.toISOString().slice(0, 10);
  return localDateToUtc(iso, "00:00");
}

/** Minutos do dia (0–1439) de um instante UTC, na hora local de São Paulo. */
export function utcToLocalMinutes(date: Date): number {
  const p = saoPauloParts(date);
  return p.hour * 60 + p.minute;
}

/** "AAAA-MM-DD" de um instante, na hora local de São Paulo. */
export function utcToLocalDateString(date: Date): string {
  const p = saoPauloParts(date);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** Valida o formato AAAA-MM-DD e se a data existe de fato. */
export function isValidDateString(data: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const [y, m, d] = data.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
  );
}

/** Minutos atuais do dia em São Paulo (para bloquear slots no passado). */
export function nowLocalMinutes(): number {
  const p = saoPauloParts(new Date());
  return p.hour * 60 + p.minute;
}

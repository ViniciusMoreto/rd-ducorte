import { prisma } from "../../config/prisma.js";
import {
  hhmmToMinutes,
  isValidDateString,
  localDateToUtc,
  localDayEndUtc,
  nowLocalMinutes,
  saoPauloParts,
  utcToLocalDateString,
} from "../../utils/dates.js";
import { badRequest, notFound } from "../../utils/errors.js";
import {
  calcularSlots,
  type Intervalo,
} from "./availability.js";

// Monta os dados do dia (jornada, pausas, bloqueios, agendamentos) e calcula os slots.
// Jornada: WorkingHour do profissional no dia da semana; se não houver, usa a
// padrão da barbearia (professionalId null). Sem jornada = fechado.
export async function disponibilidadeDoDia(
  professionalId: string,
  serviceId: string,
  data: string,
): Promise<{ data: string; duracaoMin: number; slots: string[]; fechado: boolean }> {
  if (!isValidDateString(data)) {
    throw badRequest("Data inválida. Use o formato AAAA-MM-DD.");
  }

  const servico = await prisma.service.findUnique({ where: { id: serviceId } });
  if (!servico || !servico.ativo) {
    throw notFound("Serviço não encontrado ou inativo.");
  }
  const profissional = await prisma.professional.findUnique({
    where: { id: professionalId },
  });
  if (!profissional || !profissional.ativo) {
    throw notFound("Profissional não encontrado ou inativo.");
  }

  const diaInicioUtc = localDateToUtc(data, "00:00");
  const diaFimUtc = localDayEndUtc(data);
  const diaSemana = saoPauloParts(diaInicioUtc).weekday;
  const hoje = utcToLocalDateString(new Date());
  const agoraMin = data === hoje ? nowLocalMinutes() : null;

  // --- Jornada do dia ---
  const horas = await prisma.workingHour.findMany({
    where: {
      ativo: true,
      diaSemana,
      OR: [{ professionalId }, { professionalId: null }],
    },
    orderBy: { professionalId: "desc" }, // específico do profissional primeiro
  });
  const jornadaDb =
    horas.find((h) => h.professionalId === professionalId) ??
    horas.find((h) => h.professionalId === null);
  const jornada: Intervalo | null = jornadaDb
    ? { inicioMin: hhmmToMinutes(jornadaDb.abertura), fimMin: hhmmToMinutes(jornadaDb.fechamento) }
    : null;

  // --- Pausas fixas (almoço etc.): do profissional + padrão; do dia da semana ou todos os dias ---
  const pausasDb = await prisma.break.findMany({
    where: {
      ativo: true,
      OR: [
        { professionalId, diaSemana },
        { professionalId, diaSemana: null, data: null },
        { professionalId, data: { gte: diaInicioUtc, lt: diaFimUtc } },
        { professionalId: null, diaSemana },
        { professionalId: null, diaSemana: null, data: null },
        { professionalId: null, data: { gte: diaInicioUtc, lt: diaFimUtc } },
      ],
    },
  });
  const pausas: Intervalo[] = pausasDb.map((b) => ({
    inicioMin: hhmmToMinutes(b.inicio),
    fimMin: hhmmToMinutes(b.fim),
  }));

  // --- Bloqueios pontuais que tocam o dia ---
  const bloqueiosDb = await prisma.scheduleBlock.findMany({
    where: {
      inicio: { lt: diaFimUtc },
      fim: { gt: diaInicioUtc },
      OR: [{ professionalId }, { professionalId: null }],
    },
  });
  // Recorte para o dia local: minutos contados a partir da meia-noite de São Paulo.
  const bloqueios: Intervalo[] = bloqueiosDb.map((b) => ({
    inicioMin: Math.max(0, Math.floor((b.inicio.getTime() - diaInicioUtc.getTime()) / 60000)),
    fimMin: Math.min(24 * 60, Math.ceil((b.fim.getTime() - diaInicioUtc.getTime()) / 60000)),
  }));

  // --- Agendamentos ativos do profissional no dia (PENDING/CONFIRMED) ---
  const agendamentosDb = await prisma.appointment.findMany({
    where: {
      professionalId,
      status: { in: ["PENDING", "CONFIRMED"] },
      dataHora: { gte: diaInicioUtc, lt: diaFimUtc },
    },
    select: { dataHora: true, duracaoMin: true },
  });
  const agendamentos: Intervalo[] = agendamentosDb.map((a) => {
    const inicioMin = Math.floor((a.dataHora.getTime() - diaInicioUtc.getTime()) / 60000);
    return { inicioMin, fimMin: inicioMin + a.duracaoMin };
  });

  const slots = calcularSlots({
    jornada,
    pausas,
    bloqueios,
    agendamentos,
    duracaoMin: servico.duracaoMin,
    agoraMin,
  });

  return { data, duracaoMin: servico.duracaoMin, slots, fechado: jornada === null };
}

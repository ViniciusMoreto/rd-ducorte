import { prisma } from "../../config/prisma.js";
import {
  hhmmToMinutes,
  isValidDateString,
  localDateToUtc,
  localDayEndUtc,
  saoPauloParts,
  utcToLocalDateString,
} from "../../utils/dates.js";
import { badRequest, forbidden, notFound } from "../../utils/errors.js";
import { calcularSlots, type Intervalo } from "../schedules/availability.js";
import { disponibilidadeDoDia } from "../schedules/schedules.service.js";

// ---------------------------------------------------------------------------
// Criação de agendamento — com proteção contra reserva simultânea:
// tudo acontece dentro de uma transação Prisma e o conflito é re-checado
// DENTRO dela, lendo os agendamentos mais recentes do profissional no dia.
// (Em produção com alto volume, o ideal seria complementar com lock
//  pessimista — ex.: SELECT ... FOR UPDATE ou advisory lock — mas a
//  re-checagem transacional já elimina a janela do "ler e depois escrever".)
// ---------------------------------------------------------------------------

export async function criarAgendamento(input: {
  userId: string;
  professionalId: string;
  serviceId: string;
  data: string; // AAAA-MM-DD (São Paulo)
  hora: string; // HH:MM (São Paulo)
}) {
  if (!isValidDateString(input.data)) {
    throw badRequest("Data inválida. Use o formato AAAA-MM-DD.");
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.hora)) {
    throw badRequest("Horário inválido. Use HH:MM.");
  }
  const inicioUtc = localDateToUtc(input.data, input.hora);
  if (inicioUtc <= new Date()) {
    throw badRequest("O agendamento precisa ser para uma data e hora futuras.");
  }

  return prisma.$transaction(async (tx) => {
    const servico = await tx.service.findUnique({ where: { id: input.serviceId } });
    if (!servico || !servico.ativo) {
      throw notFound("Serviço não encontrado ou inativo.");
    }
    const profissional = await tx.professional.findUnique({
      where: { id: input.professionalId },
    });
    if (!profissional || !profissional.ativo) {
      throw notFound("Profissional não encontrado ou inativo.");
    }

    // Re-checagem de disponibilidade DENTRO da transação: recalcula os slots
    // com os dados mais recentes (jornada, pausas, bloqueios, agendamentos).
    const diaInicioUtc = localDateToUtc(input.data, "00:00");
    const diaFimUtc = localDayEndUtc(input.data);
    const diaSemana = saoPauloParts(diaInicioUtc).weekday;

    const horas = await tx.workingHour.findMany({
      where: {
        ativo: true,
        diaSemana,
        OR: [{ professionalId: input.professionalId }, { professionalId: null }],
      },
    });
    const jornadaDb =
      horas.find((h) => h.professionalId === input.professionalId) ??
      horas.find((h) => h.professionalId === null);
    const jornada: Intervalo | null = jornadaDb
      ? {
          inicioMin: hhmmToMinutes(jornadaDb.abertura),
          fimMin: hhmmToMinutes(jornadaDb.fechamento),
        }
      : null;

    const pausasDb = await tx.break.findMany({
      where: {
        ativo: true,
        OR: [
          { professionalId: input.professionalId, diaSemana },
          { professionalId: input.professionalId, diaSemana: null, data: null },
          { professionalId: input.professionalId, data: { gte: diaInicioUtc, lt: diaFimUtc } },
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

    const bloqueiosDb = await tx.scheduleBlock.findMany({
      where: {
        inicio: { lt: diaFimUtc },
        fim: { gt: diaInicioUtc },
        OR: [{ professionalId: input.professionalId }, { professionalId: null }],
      },
    });
    const bloqueios: Intervalo[] = bloqueiosDb.map((b) => ({
      inicioMin: Math.max(0, Math.floor((b.inicio.getTime() - diaInicioUtc.getTime()) / 60000)),
      fimMin: Math.min(24 * 60, Math.ceil((b.fim.getTime() - diaInicioUtc.getTime()) / 60000)),
    }));

    // Agendamentos ativos lidos DENTRO da transação — é aqui que a reserva
    // simultânea é detectada: se outro cliente reservou o mesmo horário um
    // instante antes, o slot já não aparece como livre.
    const agendamentosDb = await tx.appointment.findMany({
      where: {
        professionalId: input.professionalId,
        status: { in: ["PENDING", "CONFIRMED"] },
        dataHora: { gte: diaInicioUtc, lt: diaFimUtc },
      },
      select: { dataHora: true, duracaoMin: true },
    });
    const agendamentos: Intervalo[] = agendamentosDb.map((a) => {
      const inicioMin = Math.floor(
        (a.dataHora.getTime() - diaInicioUtc.getTime()) / 60000,
      );
      return { inicioMin, fimMin: inicioMin + a.duracaoMin };
    });

    const hoje = utcToLocalDateString(new Date());
    const agoraMin =
      input.data === hoje
        ? saoPauloParts(new Date()).hour * 60 + saoPauloParts(new Date()).minute
        : null;

    const slots = calcularSlots({
      jornada,
      pausas,
      bloqueios,
      agendamentos,
      duracaoMin: servico.duracaoMin,
      agoraMin,
    });
    if (!slots.includes(input.hora)) {
      throw badRequest(
        "Este horário não está mais disponível. Escolha outro horário.",
      );
    }

    // Snapshot do serviço no momento da reserva.
    return tx.appointment.create({
      data: {
        userId: input.userId,
        professionalId: input.professionalId,
        serviceId: input.serviceId,
        dataHora: inicioUtc,
        duracaoMin: servico.duracaoMin,
        precoCentavos: servico.precoCentavos,
        nomeServicoSnapshot: servico.nome,
        status: "PENDING",
      },
      include: {
        professional: { select: { id: true, nome: true } },
        service: { select: { id: true, nome: true } },
      },
    });
  });
}

/** Lista os agendamentos do próprio cliente (com filtros opcionais). */
export async function listarMeusAgendamentos(
  userId: string,
  filtro: { status?: string; aPartirDe?: string },
) {
  return prisma.appointment.findMany({
    where: {
      userId,
      ...(filtro.status ? { status: filtro.status as never } : {}),
      ...(filtro.aPartirDe ? { dataHora: { gte: new Date(filtro.aPartirDe) } } : {}),
    },
    orderBy: { dataHora: "asc" },
    include: {
      professional: { select: { id: true, nome: true } },
      service: { select: { id: true, nome: true } },
    },
  });
}

/** Busca um agendamento do próprio cliente (nunca de outro). */
export async function buscarMeuAgendamento(userId: string, id: string) {
  const ag = await prisma.appointment.findUnique({
    where: { id },
    include: {
      professional: { select: { id: true, nome: true } },
      service: { select: { id: true, nome: true } },
    },
  });
  if (!ag || ag.userId !== userId) {
    throw notFound("Agendamento não encontrado.");
  }
  return ag;
}

const CANCELAMENTO_ANTECEDENCIA_MS = 3 * 60 * 60 * 1000; // 3 horas

/**
 * Regra de cancelamento pelo cliente (pura e testável): só até 3h antes do
 * horário agendado. Retorna true quando o cancelamento ainda é permitido.
 */
export function podeCancelarAgendamento(
  dataHora: Date,
  agora: Date = new Date(),
): boolean {
  return dataHora.getTime() - agora.getTime() >= CANCELAMENTO_ANTECEDENCIA_MS;
}

/** Cancelamento pelo cliente: só os próprios e até 3h antes do horário. */
export async function cancelarMeuAgendamento(userId: string, id: string) {
  const ag = await prisma.appointment.findUnique({ where: { id } });
  if (!ag || ag.userId !== userId) {
    throw notFound("Agendamento não encontrado.");
  }
  if (ag.status === "CANCELLED") {
    throw badRequest("Este agendamento já foi cancelado.");
  }
  if (ag.status === "REJECTED") {
    throw badRequest("Este agendamento foi recusado pela barbearia.");
  }
  if (!podeCancelarAgendamento(ag.dataHora)) {
    throw forbidden(
      "O cancelamento só é permitido até 3 horas antes do horário agendado. Fale com a barbearia.",
    );
  }
  return prisma.appointment.update({
    where: { id },
    data: { status: "CANCELLED" },
  });
}

/** Re-exporta a disponibilidade pública para uso nas rotas. */
export { disponibilidadeDoDia };

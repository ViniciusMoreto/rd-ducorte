// RD DuCorte — Seed idempotente (upsert).
// Cria os 11 serviços, o profissional Ronald Christyan, o expediente padrão
// (Ter–Sáb 09:00–19:00, Seg e Dom fechado) e o almoço (12:30–13:30).
// NENHUM cliente, agendamento ou dado fictício é criado aqui.

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const SERVICOS = [
  { nome: "Corte Normal", precoCentavos: 3500, duracaoMin: 30 },
  { nome: "Navalhado", precoCentavos: 4000, duracaoMin: 45 },
  { nome: "Pezinho", precoCentavos: 1500, duracaoMin: 15 },
  { nome: "Barba", precoCentavos: 2500, duracaoMin: 30 },
  { nome: "Barba Pigmentada", precoCentavos: 1500, duracaoMin: 30 },
  { nome: "Pigmentação", precoCentavos: 3000, duracaoMin: 30 },
  { nome: "Sobrancelha", precoCentavos: 500, duracaoMin: 15 },
  { nome: "Luzes", precoCentavos: 8000, duracaoMin: 90 },
  { nome: "Nevou", precoCentavos: 13000, duracaoMin: 120 },
  { nome: "Gel", precoCentavos: 2000, duracaoMin: 15 },
  { nome: "Pacote mensal", precoCentavos: 10500, duracaoMin: 30 },
] as const;

async function main() {
  // Serviços (upsert por nome, que é único)
  for (const s of SERVICOS) {
    await prisma.service.upsert({
      where: { nome: s.nome },
      update: { precoCentavos: s.precoCentavos, duracaoMin: s.duracaoMin, ativo: true },
      create: { nome: s.nome, precoCentavos: s.precoCentavos, duracaoMin: s.duracaoMin },
    });
  }
  console.log(`Serviços: ${SERVICOS.length} (upsert ok).`);

  // Profissional Ronald Christyan (só o nome; especialidades/descrição vazias)
  const ronald = await prisma.professional.upsert({
    where: { id: "ronald-christyan" },
    update: { nome: "Ronald Christyan", ativo: true },
    create: { id: "ronald-christyan", nome: "Ronald Christyan" },
  });
  console.log(`Profissional: ${ronald.nome} (upsert ok).`);

  // Expediente padrão da barbearia: Ter–Sáb 09:00–19:00 (diaSemana 2..6).
  // Seg (1) e Dom (0): sem WorkingHour = fechado.
  for (let dia = 2; dia <= 6; dia++) {
    const existente = await prisma.workingHour.findFirst({
      where: { professionalId: null, diaSemana: dia },
    });
    if (existente) {
      await prisma.workingHour.update({
        where: { id: existente.id },
        data: { abertura: "09:00", fechamento: "19:00", ativo: true },
      });
    } else {
      await prisma.workingHour.create({
        data: { professionalId: null, diaSemana: dia, abertura: "09:00", fechamento: "19:00" },
      });
    }
  }
  console.log("Expediente padrão: Ter–Sáb 09:00–19:00.");

  // Almoço 12:30–13:30 todos os dias (professionalId null, diaSemana null).
  const almoco = await prisma.break.findFirst({
    where: { professionalId: null, diaSemana: null, data: null, descricao: "Almoço" },
  });
  if (almoco) {
    await prisma.break.update({
      where: { id: almoco.id },
      data: { inicio: "12:30", fim: "13:30", ativo: true },
    });
  } else {
    await prisma.break.create({
      data: {
        professionalId: null,
        diaSemana: null,
        data: null,
        inicio: "12:30",
        fim: "13:30",
        descricao: "Almoço",
      },
    });
  }
  console.log("Pausa: almoço 12:30–13:30.");

  // Configurações padrão da barbearia (só cria se não existir).
  await prisma.settings.upsert({
    where: { id: "unico" },
    update: {},
    create: { id: "unico", nomeBarbearia: "RD DuCorte" },
  });
  console.log("Configurações: ok.");
}

main()
  .catch((e) => {
    console.error("Seed falhou:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

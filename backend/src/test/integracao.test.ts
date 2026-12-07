// Teste de integração fim a fim (precisa de PostgreSQL migrado).
// Sem banco, todos os casos são pulados (skip) — rode `npm run test:integracao`
// com DATABASE_URL/DIRECT_URL apontando para o banco de testes.
// Ex.: DATABASE_URL=postgresql://... npx tsx --test src/test/integracao.test.ts
import { after, before, describe, it } from "node:test";
import type { TestContext } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { app } from "../app.js";
import { prisma } from "../config/prisma.js";

let server: Server;
let base: string;
let bancoDisponivel = false;

const SUFIXO = `teste-${Date.now()}`;
const SENHA = "Senha123";

let clienteId = "";
let adminId = "";
let profissionalId = "";
let servicoId = "";
let tokenCliente = "";
let tokenAdmin = "";
let dataTeste = ""; // AAAA-MM-DD (Ter–Sáb, futura)
let agendamentoId = "";

async function req(
  path: string,
  init?: RequestInit,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const text = await res.text();
  let body: Record<string, unknown> = {};
  try {
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    body = { _texto: text };
  }
  return { status: res.status, body };
}

/** Próxima data futura em dia de atendimento (Ter–Sáb). */
function proximaDataUtil(): string {
  const d = new Date();
  for (let i = 1; i <= 10; i++) {
    d.setDate(d.getDate() + 1);
    const dow = d.getDay();
    if (dow >= 2 && dow <= 6) return d.toISOString().slice(0, 10);
  }
  throw new Error("Não foi possível achar uma data Ter–Sáb.");
}

before(async () => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    bancoDisponivel = true;
  } catch {
    bancoDisponivel = false;
    return;
  }

  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  const { port } = server.address() as AddressInfo;
  base = `http://127.0.0.1:${port}`;

  const senhaHash = await bcrypt.hash(SENHA, 10);
  const cliente = await prisma.user.create({
    data: {
      nome: "Cliente Integração",
      email: `cliente-${SUFIXO}@exemplo.com`,
      senhaHash,
      papel: "CLIENTE",
    },
  });
  const admin = await prisma.user.create({
    data: {
      nome: "Admin Integração",
      email: `admin-${SUFIXO}@exemplo.com`,
      senhaHash,
      papel: "ADMIN",
    },
  });
  clienteId = cliente.id;
  adminId = admin.id;

  const profissional = await prisma.professional.create({
    data: { nome: `Profissional ${SUFIXO}` },
  });
  profissionalId = profissional.id;

  const servico = await prisma.service.create({
    data: { nome: `Navalhado ${SUFIXO}`, precoCentavos: 4000, duracaoMin: 45 },
  });
  servicoId = servico.id;

  dataTeste = proximaDataUtil();
  const diaSemana = new Date(`${dataTeste}T12:00:00-03:00`).getDay();
  await prisma.workingHour.create({
    data: {
      professionalId: profissionalId,
      diaSemana,
      abertura: "09:00",
      fechamento: "19:00",
    },
  });

  const loginCliente = await req("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: cliente.email, senha: SENHA }),
  });
  assert.equal(loginCliente.status, 200);
  tokenCliente = String(loginCliente.body.token);

  const loginAdmin = await req("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: admin.email, senha: SENHA }),
  });
  assert.equal(loginAdmin.status, 200);
  tokenAdmin = String(loginAdmin.body.token);
});

after(async () => {
  if (!bancoDisponivel) return;
  await prisma.appointment.deleteMany({ where: { userId: { in: [clienteId] } } });
  await prisma.workingHour.deleteMany({ where: { professionalId: profissionalId } });
  await prisma.service.deleteMany({ where: { id: servicoId } });
  await prisma.professional.deleteMany({ where: { id: profissionalId } });
  await prisma.user.deleteMany({ where: { id: { in: [clienteId, adminId] } } });
  await prisma.$disconnect();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

function pularSeSemBanco(t: TestContext): boolean {
  if (!bancoDisponivel) {
    t.skip("Sem PostgreSQL disponível — pulei o teste de integração.");
    return true;
  }
  return false;
}

describe("integração — fluxo completo de agendamento", () => {
  it("login devolve token + usuário com papel", (t) => {
    if (pularSeSemBanco(t)) return;
    assert.ok(tokenCliente.length > 20);
    assert.ok(tokenAdmin.length > 20);
  });

  it("disponibilidade lista 09:00 livre antes da reserva", async (t) => {
    if (pularSeSemBanco(t)) return;
    const { status, body } = await req(
      `/api/schedules/disponibilidade?professionalId=${profissionalId}&serviceId=${servicoId}&data=${dataTeste}`,
    );
    assert.equal(status, 200);
    assert.ok(Array.isArray(body.slots));
    assert.ok((body.slots as string[]).includes("09:00"));
    assert.equal(body.fechado, false);
  });

  it("criar agendamento válido responde 201 com snapshot de preço", async (t) => {
    if (pularSeSemBanco(t)) return;
    const { status, body } = await req("/api/appointments", {
      method: "POST",
      headers: { Authorization: `Bearer ${tokenCliente}` },
      body: JSON.stringify({
        professionalId: profissionalId,
        serviceId: servicoId,
        data: dataTeste,
        hora: "09:00",
      }),
    });
    assert.equal(status, 201);
    assert.equal(body.status, "PENDING");
    assert.equal(body.precoCentavos, 4000);
    assert.equal(body.nomeServicoSnapshot, `Navalhado ${SUFIXO}`);
    assert.equal(body.duracaoMin, 45);
    agendamentoId = String(body.id);
  });

  it("criar agendamento no horário ocupado responde 400", async (t) => {
    if (pularSeSemBanco(t)) return;
    const { status, body } = await req("/api/appointments", {
      method: "POST",
      headers: { Authorization: `Bearer ${tokenCliente}` },
      body: JSON.stringify({
        professionalId: profissionalId,
        serviceId: servicoId,
        data: dataTeste,
        hora: "09:15",
      }),
    });
    assert.equal(status, 400);
    assert.match(String(body.erro), /disponível/);
  });

  it("CLIENTE em /api/admin/dashboard responde 403", async (t) => {
    if (pularSeSemBanco(t)) return;
    const { status } = await req("/api/admin/dashboard", {
      headers: { Authorization: `Bearer ${tokenCliente}` },
    });
    assert.equal(status, 403);
  });

  it("ADMIN em /api/admin/dashboard responde 200 com o formato do contrato", async (t) => {
    if (pularSeSemBanco(t)) return;
    const { status, body } = await req("/api/admin/dashboard", {
      headers: { Authorization: `Bearer ${tokenAdmin}` },
    });
    assert.equal(status, 200);
    assert.equal(typeof (body.totais as Record<string, unknown>)?.clientes, "number");
    assert.equal(typeof body.receitaEstimadaCentavos, "number");
    assert.ok(Array.isArray(body.proximosAgendamentos));
    assert.ok(Array.isArray(body.servicosMaisSolicitados));
  });

  it("cancelar com menos de 3h responde 403; com mais de 3h responde 200", async (t) => {
    if (pularSeSemBanco(t)) return;
    // Agendamento "em cima da hora": criado direto no banco (a API só
    // aceita slots livres; aqui o objetivo é testar só a regra das 3h).
    const em2h = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const curto = await prisma.appointment.create({
      data: {
        userId: clienteId,
        professionalId: profissionalId,
        serviceId: servicoId,
        dataHora: em2h,
        duracaoMin: 45,
        precoCentavos: 4000,
        nomeServicoSnapshot: `Navalhado ${SUFIXO}`,
      },
    });
    const negado = await req(`/api/appointments/${curto.id}/cancelar`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${tokenCliente}` },
    });
    assert.equal(negado.status, 403);
    await prisma.appointment.delete({ where: { id: curto.id } });

    // O agendamento criado pela API é para um dia futuro (> 3h): pode cancelar.
    const ok = await req(`/api/appointments/${agendamentoId}/cancelar`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${tokenCliente}` },
    });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.status, "CANCELLED");
  });
});

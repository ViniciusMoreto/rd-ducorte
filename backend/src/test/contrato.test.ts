// Testes de contrato das rotas (HTTP, sem depender de dados no banco).
// Os casos que precisam do banco detectam a disponibilidade via /api/health
// e ajustam a expectativa (200 com banco, 503/500 sem banco).
// Rodar: npm test  (ou: npx tsx --test src/test/contrato.test.ts)
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { app } from "../app.js";
import { requireAdmin, type AuthedRequest } from "../middlewares/auth.js";
import { AppError } from "../utils/errors.js";

let server: Server;
let base: string;
let bancoDisponivel = false;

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

before(async () => {
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  const { port } = server.address() as AddressInfo;
  base = `http://127.0.0.1:${port}`;
  const health = await req("/api/health");
  bancoDisponivel = health.status === 200;
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("saúde e rotas inexistentes", () => {
  it("GET /api/health responde 200 com banco ou 503 sem banco", async () => {
    const { status, body } = await req("/api/health");
    assert.ok([200, 503].includes(status));
    assert.equal(typeof body.status, "string");
  });

  it("GET /api/rota-inexistente responde 404", async () => {
    const { status, body } = await req("/api/rota-inexistente");
    assert.equal(status, 404);
    assert.equal(body.erro, "Rota não encontrada.");
  });
});

describe("auth — validação (antes do banco)", () => {
  it("POST /api/auth/login com e-mail inválido responde 400", async () => {
    const { status, body } = await req("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "nao-e-email", senha: "12345678" }),
    });
    assert.equal(status, 400);
    assert.equal(body.erro, "Dados inválidos.");
  });

  it("POST /api/auth/cadastro com senhas diferentes responde 400", async () => {
    const { status } = await req("/api/auth/cadastro", {
      method: "POST",
      body: JSON.stringify({
        nome: "Teste",
        email: "teste@exemplo.com",
        senha: "Senha123",
        confirmarSenha: "Outra123",
      }),
    });
    assert.equal(status, 400);
  });

  it("POST /api/auth/cadastro com confirmarSenha ausente responde 400", async () => {
    // O contrato exige `confirmarSenha`; `confirmacaoSenha` (nome antigo do
    // frontend) é ignorado pelo zod e a validação falha.
    const { status } = await req("/api/auth/cadastro", {
      method: "POST",
      body: JSON.stringify({
        nome: "Teste",
        email: "teste@exemplo.com",
        senha: "Senha123",
        confirmacaoSenha: "Senha123",
      }),
    });
    assert.equal(status, 400);
  });

  it("POST /api/auth/setup com corpo inválido responde 400", async () => {
    const { status } = await req("/api/auth/setup", {
      method: "POST",
      body: JSON.stringify({ nome: "A", email: "x", senha: "curta" }),
    });
    assert.equal(status, 400);
  });

  it("GET /api/auth/setup-status responde { setupDone } com banco", async () => {
    const { status, body } = await req("/api/auth/setup-status");
    if (bancoDisponivel) {
      assert.equal(status, 200);
      assert.equal(typeof body.setupDone, "boolean");
    } else {
      assert.equal(status, 500); // sem banco, o Prisma falha
    }
  });
});

describe("autenticação e autorização", () => {
  it("GET /api/admin/dashboard sem token responde 401", async () => {
    const { status, body } = await req("/api/admin/dashboard");
    assert.equal(status, 401);
    assert.match(String(body.erro), /Token/);
  });

  it("GET /api/admin/dashboard com token inválido responde 401", async () => {
    const { status } = await req("/api/admin/dashboard", {
      headers: { Authorization: "Bearer token-invalido" },
    });
    assert.equal(status, 401);
  });

  it("POST /api/appointments sem token responde 401", async () => {
    const { status } = await req("/api/appointments", {
      method: "POST",
      body: JSON.stringify({
        professionalId: "x",
        serviceId: "y",
        data: "2026-12-15",
        hora: "09:00",
      }),
    });
    assert.equal(status, 401);
  });

  it("GET /api/users/meu-perfil sem token responde 401", async () => {
    const { status } = await req("/api/users/meu-perfil");
    assert.equal(status, 401);
  });

  it("requireAdmin: CLIENTE recebe 403; ADMIN passa; sem usuário recebe 401", async () => {
    const chamar = (papel?: "CLIENTE" | "ADMIN") =>
      new Promise<unknown>((resolve) => {
        const reqFake = {
          usuario: papel ? { id: "u1", papel } : undefined,
        } as AuthedRequest;
        requireAdmin(reqFake, undefined as never, (err?: unknown) =>
          resolve(err ?? null),
        );
      });

    const erroCliente = await chamar("CLIENTE");
    assert.ok(erroCliente instanceof AppError);
    assert.equal((erroCliente as AppError).status, 403);

    const okAdmin = await chamar("ADMIN");
    assert.equal(okAdmin, null);

    const erroSemUsuario = await chamar(undefined);
    assert.ok(erroSemUsuario instanceof AppError);
    assert.equal((erroSemUsuario as AppError).status, 401);
  });
});

describe("disponibilidade — validação (antes do banco)", () => {
  it("GET /api/schedules/disponibilidade sem parâmetros responde 400", async () => {
    const { status } = await req("/api/schedules/disponibilidade");
    assert.equal(status, 400);
  });

  it("GET /api/schedules/disponibilidade com data inválida responde 400", async () => {
    const { status } = await req(
      "/api/schedules/disponibilidade?professionalId=x&serviceId=y&data=15-12-2026",
    );
    assert.equal(status, 400);
  });
});

// Testes da regra de cancelamento (3 horas de antecedência).
// Rodar: npm test  (ou: npx tsx --test src/modules/appointments/cancelamento.test.ts)
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { podeCancelarAgendamento } from "./appointments.service.js";

const AGORA = new Date("2026-12-09T12:00:00-03:00");

describe("podeCancelarAgendamento (regra das 3h)", () => {
  it("permite cancelar com mais de 3h de antecedência", () => {
    assert.equal(
      podeCancelarAgendamento(new Date("2026-12-09T15:01:00-03:00"), AGORA),
      true,
    );
    assert.equal(
      podeCancelarAgendamento(new Date("2026-12-10T09:00:00-03:00"), AGORA),
      true,
    );
  });

  it("permite cancelar com exatamente 3h de antecedência", () => {
    assert.equal(
      podeCancelarAgendamento(new Date("2026-12-09T15:00:00-03:00"), AGORA),
      true,
    );
  });

  it("nega cancelar com menos de 3h de antecedência", () => {
    assert.equal(
      podeCancelarAgendamento(new Date("2026-12-09T14:59:00-03:00"), AGORA),
      false,
    );
    assert.equal(
      podeCancelarAgendamento(new Date("2026-12-09T13:00:00-03:00"), AGORA),
      false,
    );
  });

  it("nega cancelar um agendamento que já passou", () => {
    assert.equal(
      podeCancelarAgendamento(new Date("2026-12-09T11:00:00-03:00"), AGORA),
      false,
    );
  });
});

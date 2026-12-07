// Testes de unidade da lógica de disponibilidade (pura, sem banco).
// Rodar: npm test  (ou: npx tsx --test src/modules/schedules/availability.test.ts)
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  calcularSlots,
  intervalosSobrepoem,
  minutosParaHora,
  type CalcularSlotsInput,
} from "./availability.js";

// Jornada padrão do seed: Ter–Sáb 09:00–19:00; almoço 12:30–13:30.
const JORNADA = { inicioMin: 9 * 60, fimMin: 19 * 60 };
const ALMOCO = [{ inicioMin: 12 * 60 + 30, fimMin: 13 * 60 + 30 }];

function base(over: Partial<CalcularSlotsInput> = {}): CalcularSlotsInput {
  return {
    jornada: JORNADA,
    pausas: [],
    bloqueios: [],
    agendamentos: [],
    duracaoMin: 30,
    agoraMin: null,
    ...over,
  };
}

describe("minutosParaHora / intervalosSobrepoem", () => {
  it("formata HH:MM com zero à esquerda", () => {
    assert.equal(minutosParaHora(540), "09:00");
    assert.equal(minutosParaHora(555), "09:15");
    assert.equal(minutosParaHora(1140), "19:00");
  });

  it("intervalos [a,b) que só se tocam na borda não se sobrepõem", () => {
    assert.equal(
      intervalosSobrepoem({ inicioMin: 540, fimMin: 585 }, { inicioMin: 585, fimMin: 630 }),
      false,
    );
    assert.equal(
      intervalosSobrepoem({ inicioMin: 540, fimMin: 586 }, { inicioMin: 585, fimMin: 630 }),
      true,
    );
  });
});

describe("calcularSlots", () => {
  it("gera slots de 15 em 15 min dentro da jornada", () => {
    const slots = calcularSlots(base());
    assert.equal(slots[0], "09:00");
    assert.equal(slots[1], "09:15");
    assert.equal(slots[2], "09:30");
    // Serviço de 30 min: último início possível é 18:30 (termina 19:00).
    assert.equal(slots.at(-1), "18:30");
    assert.equal(slots.length, (19 * 60 - 9 * 60 - 30) / 15 + 1);
  });

  it("Navalhado (45 min) às 09:00 bloqueia 09:15 e 09:30", () => {
    const slots = calcularSlots(
      base({
        duracaoMin: 45,
        agendamentos: [{ inicioMin: 540, fimMin: 585 }], // 09:00–09:45
      }),
    );
    // 09:00–09:45 está ocupado; o primeiro slot livre é 09:45.
    assert.ok(!slots.includes("09:00"));
    assert.ok(!slots.includes("09:15"));
    assert.ok(!slots.includes("09:30"));
    assert.ok(slots.includes("09:45"));
  });

  it("almoço 12:30–13:30 bloqueado (serviço de 30 min)", () => {
    const slots = calcularSlots(base({ pausas: ALMOCO }));
    assert.ok(slots.includes("12:00")); // 12:00–12:30 cabe antes do almoço
    assert.ok(!slots.includes("12:15")); // 12:15–12:45 invade o almoço
    assert.ok(!slots.includes("12:30"));
    assert.ok(!slots.includes("12:45"));
    assert.ok(!slots.includes("13:00"));
    assert.ok(!slots.includes("13:15"));
    assert.ok(slots.includes("13:30"));
  });

  it("data passada rejeitada (agoraMin): só slots depois de agora", () => {
    const slots = calcularSlots(base({ agoraMin: 10 * 60 })); // agora = 10:00
    assert.ok(!slots.includes("09:00"));
    assert.ok(!slots.includes("10:00")); // começar exatamente agora não vale
    assert.ok(slots.includes("10:15"));
  });

  it("fora do expediente rejeitado: sem jornada = sem slots", () => {
    assert.deepEqual(calcularSlots(base({ jornada: null })), []);
  });

  it("serviço que não cabe antes do fechamento é rejeitado", () => {
    const slots = calcularSlots(base({ duracaoMin: 90 }));
    // 90 min: último início é 17:30 (termina 19:00); 17:45 já não cabe.
    assert.equal(slots.at(-1), "17:30");
    assert.ok(!slots.includes("17:45"));
    assert.ok(!slots.includes("18:00"));
  });

  it("serviço mais longo que a jornada não tem slots", () => {
    assert.deepEqual(calcularSlots(base({ duracaoMin: 601 })), []);
  });

  it("bloqueio pontual (folga) remove os slots do intervalo", () => {
    const slots = calcularSlots(
      base({
        bloqueios: [{ inicioMin: 15 * 60, fimMin: 17 * 60 }], // 15:00–17:00
      }),
    );
    assert.ok(slots.includes("14:30")); // 14:30–15:00 cabe antes
    assert.ok(!slots.includes("14:45")); // 14:45–15:15 invade o bloqueio
    assert.ok(!slots.includes("15:00"));
    assert.ok(!slots.includes("16:30"));
    assert.ok(!slots.includes("16:45")); // 16:45–17:15 invade o bloqueio
    assert.ok(slots.includes("17:00"));
  });

  it("reserva simultânea simulada: o 2º create re-calcula e perde o slot", () => {
    // Dois clientes veem 09:00 livre ao mesmo tempo. O 1º confirma.
    const antes = calcularSlots(base({ duracaoMin: 45 }));
    assert.ok(antes.includes("09:00"));

    // A re-checagem DENTRO da transação do 2º create lê o agendamento do 1º
    // (o service re-executa calcularSlots com os dados mais recentes).
    const depois = calcularSlots(
      base({
        duracaoMin: 45,
        agendamentos: [{ inicioMin: 540, fimMin: 585 }], // agendamento do 1º
      }),
    );
    assert.ok(!depois.includes("09:00"));
    assert.ok(!depois.includes("09:15"));
    assert.ok(!depois.includes("09:30"));
    // A rota rejeita com 400 quando o slot pedido não está na lista.
  });
});

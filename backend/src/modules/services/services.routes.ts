import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { notFound } from "../../utils/errors.js";

export const servicesRouter = Router();

// GET /api/services — público, só serviços ativos
servicesRouter.get("/", async (_req, res, next) => {
  try {
    const servicos = await prisma.service.findMany({
      where: { ativo: true },
      orderBy: { precoCentavos: "asc" },
      select: {
        id: true,
        nome: true,
        descricao: true,
        precoCentavos: true,
        duracaoMin: true,
        ativo: true,
      },
    });
    res.json(servicos);
  } catch (err) {
    next(err);
  }
});

// GET /api/services/:id — público, só se ativo
servicesRouter.get("/:id", async (req, res, next) => {
  try {
    const servico = await prisma.service.findUnique({ where: { id: req.params.id as string } });
    if (!servico || !servico.ativo) throw notFound("Serviço não encontrado.");
    res.json(servico);
  } catch (err) {
    next(err);
  }
});

// Schema compartilhado com o admin (CRUD em modules/admin).
export const serviceSchema = z.object({
  nome: z.string().min(2, "Informe o nome do serviço.").max(120),
  descricao: z.string().max(500).nullable().optional(),
  precoCentavos: z
    .number()
    .int("O preço deve ser um valor inteiro em centavos.")
    .min(0, "O preço não pode ser negativo."),
  duracaoMin: z
    .number()
    .int("A duração deve ser em minutos inteiros.")
    .min(5, "A duração mínima é de 5 minutos.")
    .max(480, "A duração máxima é de 8 horas."),
  ativo: z.boolean().optional(),
});

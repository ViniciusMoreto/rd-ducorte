import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { notFound } from "../../utils/errors.js";

export const professionalsRouter = Router();

// GET /api/professionals — público, só profissionais ativos
professionalsRouter.get("/", async (_req, res, next) => {
  try {
    const profissionais = await prisma.professional.findMany({
      where: { ativo: true },
      orderBy: { nome: "asc" },
      select: {
        id: true,
        nome: true,
        especialidades: true,
        descricao: true,
        fotoUrl: true,
        ativo: true,
      },
    });
    res.json(profissionais);
  } catch (err) {
    next(err);
  }
});

// GET /api/professionals/:id — público, só se ativo
professionalsRouter.get("/:id", async (req, res, next) => {
  try {
    const profissional = await prisma.professional.findUnique({
      where: { id: req.params.id as string },
    });
    if (!profissional || !profissional.ativo) {
      throw notFound("Profissional não encontrado.");
    }
    res.json(profissional);
  } catch (err) {
    next(err);
  }
});

// Schema compartilhado com o admin (CRUD em modules/admin).
export const professionalSchema = z.object({
  nome: z.string().min(2, "Informe o nome do profissional.").max(120),
  especialidades: z.string().max(500).nullable().optional(),
  descricao: z.string().max(1000).nullable().optional(),
  fotoUrl: z.string().url("URL da foto inválida.").nullable().optional(),
  ativo: z.boolean().optional(),
});

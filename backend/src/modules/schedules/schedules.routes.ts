import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate, requireAdmin, type AuthedRequest } from "../../middlewares/auth.js";
import { validateBody, validateQuery } from "../../middlewares/validate.js";
import { badRequest, notFound } from "../../utils/errors.js";
import { disponibilidadeDoDia } from "./schedules.service.js";

export const schedulesRouter = Router();

const disponibilidadeQuery = z.object({
  professionalId: z.string().min(1, "Informe o profissional."),
  serviceId: z.string().min(1, "Informe o serviço."),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida. Use AAAA-MM-DD."),
});

// GET /api/schedules/disponibilidade?professionalId&serviceId&data=AAAA-MM-DD (público)
schedulesRouter.get(
  "/disponibilidade",
  validateQuery(disponibilidadeQuery),
  async (req, res, next) => {
    try {
      const { professionalId, serviceId, data } = req.query as unknown as z.infer<
        typeof disponibilidadeQuery
      >;
      const resultado = await disponibilidadeDoDia(professionalId, serviceId, data);
      res.json(resultado);
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/schedules/horarios-publicos — público, expediente padrão da barbearia.
// (O CRUD completo continua em /api/schedules/horarios, restrito ao admin.)
schedulesRouter.get("/horarios-publicos", async (_req, res, next) => {
  try {
    const horas = await prisma.workingHour.findMany({
      where: { professionalId: null, ativo: true },
      orderBy: { diaSemana: "asc" },
      select: { id: true, diaSemana: true, abertura: true, fechamento: true, ativo: true },
    });
    res.json(horas);
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// CRUD admin de horários (WorkingHour), pausas (Break) e bloqueios (ScheduleBlock)
// ---------------------------------------------------------------------------

const horaSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Horário inválido. Use HH:MM.");

const workingHourSchema = z.object({
  professionalId: z.string().nullable().optional(),
  diaSemana: z.number().int().min(0).max(6),
  abertura: horaSchema,
  fechamento: horaSchema,
  ativo: z.boolean().optional(),
});

const breakSchema = z.object({
  professionalId: z.string().nullable().optional(),
  diaSemana: z.number().int().min(0).max(6).nullable().optional(),
  data: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida. Use AAAA-MM-DD.")
    .nullable()
    .optional(),
  inicio: horaSchema,
  fim: horaSchema,
  descricao: z.string().max(200).nullable().optional(),
  ativo: z.boolean().optional(),
});

const blockSchema = z.object({
  professionalId: z.string().nullable().optional(),
  inicio: z.string().datetime("Data/hora de início inválida (ISO 8601)."),
  fim: z.string().datetime("Data/hora de fim inválida (ISO 8601)."),
  motivo: z.string().max(200).nullable().optional(),
});

const admin = [authenticate, requireAdmin];

function crud<T extends object>(
  router: Router,
  base: string,
  schema: z.ZodObject<z.ZodRawShape>,
  model: "workingHour" | "break" | "scheduleBlock",
  orderBy: Record<string, string>[],
) {
  // Listar todos
  router.get(base, ...admin, async (_req, res, next) => {
    try {
      const itens = await (prisma[model] as never as { findMany: (a: unknown) => Promise<unknown[]> }).findMany({
        orderBy: orderBy as never,
      });
      res.json(itens);
    } catch (err) {
      next(err);
    }
  });

  // Criar
  router.post(base, ...admin, validateBody(schema), async (req, res, next) => {
    try {
      const data = req.body as Record<string, unknown>;
      // Início precisa ser antes do fim (vale para "HH:MM" e ISO 8601).
      if (
        typeof data.inicio === "string" &&
        typeof data.fim === "string" &&
        data.inicio >= data.fim
      ) {
        throw badRequest("O início deve ser antes do fim.");
      }
      if (model === "break" && typeof data.data === "string") {
        data.data = new Date(`${data.data}T00:00:00.000Z`);
      }
      const item = await (prisma[model] as never as { create: (a: unknown) => Promise<unknown> }).create({
        data: data as never,
      });
      res.status(201).json(item);
    } catch (err) {
      next(err);
    }
  });

  // Atualizar
  router.patch(`${base}/:id`, ...admin, validateBody(schema.partial()), async (req, res, next) => {
    try {
      const data = req.body as Record<string, unknown>;
      if (
        typeof data.inicio === "string" &&
        typeof data.fim === "string" &&
        data.inicio >= data.fim
      ) {
        throw badRequest("O início deve ser antes do fim.");
      }
      if (model === "break" && typeof data.data === "string") {
        data.data = new Date(`${data.data}T00:00:00.000Z`);
      }
      const item = await (prisma[model] as never as { update: (a: unknown) => Promise<unknown> }).update({
        where: { id: (req.params as { id: string }).id },
        data: data as never,
      });
      res.json(item);
    } catch (err) {
      next(err);
    }
  });

  // Excluir
  router.delete(`${base}/:id`, ...admin, async (req, res, next) => {
    try {
      await (prisma[model] as never as { delete: (a: unknown) => Promise<unknown> }).delete({
        where: { id: (req.params as { id: string }).id },
      });
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });
}

crud(schedulesRouter, "/horarios", workingHourSchema, "workingHour", [
  { diaSemana: "asc" },
  { abertura: "asc" },
]);
crud(schedulesRouter, "/pausas", breakSchema, "break", [
  { diaSemana: "asc" },
  { inicio: "asc" },
]);
crud(schedulesRouter, "/bloqueios", blockSchema, "scheduleBlock", [
  { inicio: "asc" },
]);

// GET /api/schedules/horarios/:id etc. — detalhe (admin)
schedulesRouter.get("/horarios/:id", ...admin, async (req, res, next) => {
  try {
    const item = await prisma.workingHour.findUnique({ where: { id: req.params.id as string } });
    if (!item) throw notFound("Horário não encontrado.");
    res.json(item);
  } catch (err) {
    next(err);
  }
});

export type { AuthedRequest };

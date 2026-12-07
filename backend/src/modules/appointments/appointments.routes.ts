import { Router } from "express";
import { z } from "zod";
import { authenticate, type AuthedRequest } from "../../middlewares/auth.js";
import { validateBody } from "../../middlewares/validate.js";
import {
  buscarMeuAgendamento,
  cancelarMeuAgendamento,
  criarAgendamento,
  listarMeusAgendamentos,
} from "./appointments.service.js";

export const appointmentsRouter = Router();

// Todas as rotas de agendamento do cliente exigem login.
appointmentsRouter.use(authenticate);

const criarSchema = z.object({
  professionalId: z.string().min(1, "Informe o profissional."),
  serviceId: z.string().min(1, "Informe o serviço."),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida. Use AAAA-MM-DD."),
  hora: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Horário inválido. Use HH:MM."),
});

const listarQuerySchema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "REJECTED", "CANCELLED"]).optional(),
  aPartirDe: z.string().datetime().optional(),
});

// POST /api/appointments — criar agendamento (status inicial PENDING)
appointmentsRouter.post("/", validateBody(criarSchema), async (req, res, next) => {
  try {
    const dados = req.body as z.infer<typeof criarSchema>;
    const agendamento = await criarAgendamento({
      userId: (req as AuthedRequest).usuario!.id,
      ...dados,
    });
    res.status(201).json(agendamento);
  } catch (err) {
    next(err);
  }
});

// GET /api/appointments — listar os próprios agendamentos
appointmentsRouter.get("/", async (req, res, next) => {
  try {
    const filtro = listarQuerySchema.safeParse(req.query);
    const agendamentos = await listarMeusAgendamentos(
      (req as AuthedRequest).usuario!.id,
      filtro.success ? filtro.data : {},
    );
    res.json(agendamentos);
  } catch (err) {
    next(err);
  }
});

// GET /api/appointments/:id — detalhe do próprio agendamento
appointmentsRouter.get("/:id", async (req, res, next) => {
  try {
    const agendamento = await buscarMeuAgendamento(
      (req as AuthedRequest).usuario!.id,
      req.params.id as string,
    );
    res.json(agendamento);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/appointments/:id/cancelar — só os próprios, até 3h antes
appointmentsRouter.patch("/:id/cancelar", async (req, res, next) => {
  try {
    const agendamento = await cancelarMeuAgendamento(
      (req as AuthedRequest).usuario!.id,
      req.params.id as string,
    );
    res.json(agendamento);
  } catch (err) {
    next(err);
  }
});

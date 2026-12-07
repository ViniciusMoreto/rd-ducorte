import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate, requireAdmin, type AuthedRequest } from "../../middlewares/auth.js";
import { uploadFotoMiddleware } from "../../middlewares/upload.js";
import { validateBody, validateQuery } from "../../middlewares/validate.js";
import { localDateToUtc, localDayEndUtc } from "../../utils/dates.js";
import { badRequest, conflict, notFound } from "../../utils/errors.js";
import { serviceSchema } from "../services/services.routes.js";
import { professionalSchema } from "../professionals/professionals.routes.js";

export const adminRouter = Router();

// TODAS as rotas /api/admin exigem login + papel ADMIN.
adminRouter.use(authenticate, requireAdmin);

// ---------------------------------------------------------------------------
// Dashboard — agregações reais (com filtro de período via query)
// ---------------------------------------------------------------------------

const periodoQuery = z.object({
  inicio: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida. Use AAAA-MM-DD.")
    .optional(),
  fim: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida. Use AAAA-MM-DD.")
    .optional(),
});

adminRouter.get(
  "/dashboard",
  validateQuery(periodoQuery),
  async (req, res, next) => {
    try {
      const { inicio, fim } = req.query as unknown as z.infer<typeof periodoQuery>;
      // Período padrão: últimos 30 dias. O filtro usa a data do agendamento.
      const inicioDt = inicio
        ? localDateToUtc(inicio, "00:00")
        : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const fimDt = fim ? localDayEndUtc(fim) : new Date();

      const hojeInicio = localDateToUtc(
        new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }),
        "00:00",
      );
      const hojeFim = localDayEndUtc(
        new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }),
      );

      const [totalClientes, totalProfissionais, totalServicos, porStatus, hoje, receita, proximos, maisSolicitados] =
        await Promise.all([
          prisma.user.count({ where: { papel: "CLIENTE" } }),
          prisma.professional.count({ where: { ativo: true } }),
          prisma.service.count({ where: { ativo: true } }),
          prisma.appointment.groupBy({
            by: ["status"],
            where: { dataHora: { gte: inicioDt, lt: fimDt } },
            _count: true,
          }),
          prisma.appointment.count({
            where: { dataHora: { gte: hojeInicio, lt: hojeFim } },
          }),
          prisma.appointment.aggregate({
            where: {
              status: "CONFIRMED",
              dataHora: { gte: inicioDt, lt: fimDt },
            },
            _sum: { precoCentavos: true },
          }),
          prisma.appointment.findMany({
            where: {
              status: { in: ["PENDING", "CONFIRMED"] },
              dataHora: { gte: new Date() },
            },
            orderBy: { dataHora: "asc" },
            take: 10,
            include: {
              user: { select: { id: true, nome: true, telefone: true } },
              professional: { select: { id: true, nome: true } },
            },
          }),
          prisma.appointment.groupBy({
            by: ["serviceId", "nomeServicoSnapshot"],
            where: { dataHora: { gte: inicioDt, lt: fimDt } },
            _count: true,
            orderBy: { _count: { serviceId: "desc" } },
            take: 5,
          }),
        ]);

      const statusMap: Record<string, number> = {
        PENDING: 0,
        CONFIRMED: 0,
        REJECTED: 0,
        CANCELLED: 0,
      };
      for (const g of porStatus) statusMap[g.status] = g._count;

      res.json({
        periodo: {
          inicio: inicioDt.toISOString(),
          fim: fimDt.toISOString(),
        },
        totais: {
          clientes: totalClientes,
          profissionais: totalProfissionais,
          servicos: totalServicos,
          agendamentosHoje: hoje,
        },
        porStatus: statusMap,
        // Receita estimada = soma dos preços (snapshot) dos CONFIRMADOS no período, em centavos.
        receitaEstimadaCentavos: receita._sum.precoCentavos ?? 0,
        proximosAgendamentos: proximos,
        servicosMaisSolicitados: maisSolicitados.map((s) => ({
          serviceId: s.serviceId,
          nome: s.nomeServicoSnapshot,
          total: s._count,
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// Agendamentos (admin)
// ---------------------------------------------------------------------------

const agendamentosQuery = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "REJECTED", "CANCELLED"]).optional(),
  professionalId: z.string().optional(),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  clienteId: z.string().optional(),
  // Busca por nome/e-mail do cliente ou nome do serviço.
  busca: z.string().optional(),
});

adminRouter.get(
  "/agendamentos",
  validateQuery(agendamentosQuery),
  async (req, res, next) => {
    try {
      const q = req.query as unknown as z.infer<typeof agendamentosQuery>;
      const busca = q.busca?.trim();
      const agendamentos = await prisma.appointment.findMany({
        where: {
          ...(q.status ? { status: q.status } : {}),
          ...(q.professionalId ? { professionalId: q.professionalId } : {}),
          ...(q.clienteId ? { userId: q.clienteId } : {}),
          ...(q.data
            ? {
                dataHora: {
                  gte: localDateToUtc(q.data, "00:00"),
                  lt: localDayEndUtc(q.data),
                },
              }
            : {}),
          ...(busca
            ? {
                OR: [
                  { user: { nome: { contains: busca, mode: "insensitive" } } },
                  { user: { email: { contains: busca, mode: "insensitive" } } },
                  { service: { nome: { contains: busca, mode: "insensitive" } } },
                ],
              }
            : {}),
        },
        orderBy: { dataHora: "asc" },
        include: {
          user: { select: { id: true, nome: true, email: true, telefone: true } },
          professional: { select: { id: true, nome: true } },
          service: { select: { id: true, nome: true } },
        },
      });
      res.json(agendamentos);
    } catch (err) {
      next(err);
    }
  },
);

const statusAgendamentoSchema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "REJECTED", "CANCELLED"]),
});

// PATCH /api/admin/agendamentos/:id — confirmar, recusar ou cancelar (admin pode qualquer um)
adminRouter.patch(
  "/agendamentos/:id",
  validateBody(statusAgendamentoSchema),
  async (req, res, next) => {
    try {
      const { status } = req.body as z.infer<typeof statusAgendamentoSchema>;
      const agendamento = await prisma.appointment.update({
        where: { id: req.params.id as string },
        data: { status },
        include: {
          user: { select: { id: true, nome: true } },
          professional: { select: { id: true, nome: true } },
        },
      });
      res.json(agendamento);
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// Clientes (admin)
// ---------------------------------------------------------------------------

adminRouter.get("/clientes", async (req, res, next) => {
  try {
    const busca = typeof req.query.busca === "string" ? req.query.busca.trim() : "";
    const clientes = await prisma.user.findMany({
      where: {
        papel: "CLIENTE",
        ...(busca
          ? {
              OR: [
                { nome: { contains: busca, mode: "insensitive" } },
                { email: { contains: busca, mode: "insensitive" } },
                { telefone: { contains: busca } },
              ],
            }
          : {}),
      },
      orderBy: { nome: "asc" },
      select: {
        id: true,
        nome: true,
        email: true,
        telefone: true,
        papel: true,
        ativo: true,
        createdAt: true,
        _count: { select: { agendamentos: true } },
      },
    });
    res.json(clientes);
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/clientes/:id — com histórico de agendamentos
adminRouter.get("/clientes/:id", async (req, res, next) => {
  try {
    const cliente = await prisma.user.findUnique({
      where: { id: req.params.id as string },
      select: {
        id: true,
        nome: true,
        email: true,
        telefone: true,
        papel: true,
        ativo: true,
        createdAt: true,
        agendamentos: {
          orderBy: { dataHora: "desc" },
          include: { professional: { select: { nome: true } } },
        },
      },
    });
    if (!cliente || cliente.papel !== "CLIENTE") {
      throw notFound("Cliente não encontrado.");
    }
    res.json(cliente);
  } catch (err) {
    next(err);
  }
});

const clienteUpdateSchema = z.object({
  nome: z.string().min(2).max(120).optional(),
  telefone: z.string().min(8).max(20).nullable().optional(),
  ativo: z.boolean().optional(),
});

// PATCH /api/admin/clientes/:id — editar ou ativar/desativar
adminRouter.patch(
  "/clientes/:id",
  validateBody(clienteUpdateSchema),
  async (req, res, next) => {
    try {
      const cliente = await prisma.user.update({
        where: { id: req.params.id as string },
        data: req.body as z.infer<typeof clienteUpdateSchema>,
        select: {
          id: true,
          nome: true,
          email: true,
          telefone: true,
          papel: true,
          ativo: true,
        },
      });
      res.json(cliente);
    } catch (err) {
      next(err);
    }
  },
);

// DELETE /api/admin/clientes/:id — só sem agendamentos; senão, desativar.
adminRouter.delete("/clientes/:id", async (req, res, next) => {
  try {
    const total = await prisma.appointment.count({ where: { userId: req.params.id as string } });
    if (total > 0) {
      throw conflict(
        "Este cliente tem agendamentos registrados e não pode ser excluído. Desative a conta em vez disso.",
      );
    }
    await prisma.user.delete({ where: { id: req.params.id as string } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Serviços (admin)
// ---------------------------------------------------------------------------

adminRouter.get("/servicos", async (_req, res, next) => {
  try {
    const servicos = await prisma.service.findMany({ orderBy: { nome: "asc" } });
    res.json(servicos);
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/servicos", validateBody(serviceSchema), async (req, res, next) => {
  try {
    const servico = await prisma.service.create({
      data: req.body as z.infer<typeof serviceSchema>,
    });
    res.status(201).json(servico);
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  "/servicos/:id",
  validateBody(serviceSchema.partial()),
  async (req, res, next) => {
    try {
      const servico = await prisma.service.update({
        where: { id: req.params.id as string },
        data: req.body as Partial<z.infer<typeof serviceSchema>>,
      });
      res.json(servico);
    } catch (err) {
      next(err);
    }
  },
);

// DELETE /api/admin/servicos/:id — só sem agendamentos; senão, desativar.
adminRouter.delete("/servicos/:id", async (req, res, next) => {
  try {
    const total = await prisma.appointment.count({
      where: { serviceId: req.params.id as string },
    });
    if (total > 0) {
      throw conflict(
        "Este serviço tem agendamentos registrados e não pode ser excluído. Desative-o em vez disso.",
      );
    }
    await prisma.service.delete({ where: { id: req.params.id as string } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Profissionais (admin) — com upload de foto (multer, até 5 MB)
// ---------------------------------------------------------------------------

adminRouter.get("/profissionais", async (_req, res, next) => {
  try {
    const profissionais = await prisma.professional.findMany({
      orderBy: { nome: "asc" },
    });
    res.json(profissionais);
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  "/profissionais",
  uploadFotoMiddleware,
  async (req, res, next) => {
    try {
      // multipart/form-data: os campos chegam como strings; converter tipos.
      const dados = {
        nome: req.body.nome as string,
        especialidades: req.body.especialidades ?? null,
        descricao: req.body.descricao ?? null,
        fotoUrl: req.file ? `/uploads/${req.file.filename}` : null,
        ativo:
          req.body.ativo === undefined
            ? undefined
            : req.body.ativo === "true" || req.body.ativo === true,
      };
      const validado = professionalSchema
        .extend({ fotoUrl: z.string().nullable().optional() })
        .parse(dados);
      const profissional = await prisma.professional.create({ data: validado });
      res.status(201).json(profissional);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  "/profissionais/:id",
  uploadFotoMiddleware,
  async (req, res, next) => {
    try {
      const dados: Record<string, unknown> = {};
      if (req.body.nome !== undefined) dados.nome = req.body.nome;
      if (req.body.especialidades !== undefined) dados.especialidades = req.body.especialidades;
      if (req.body.descricao !== undefined) dados.descricao = req.body.descricao;
      if (req.body.ativo !== undefined) {
        dados.ativo = req.body.ativo === "true" || req.body.ativo === true;
      }
      if (req.file) dados.fotoUrl = `/uploads/${req.file.filename}`;
      if (Object.keys(dados).length === 0) {
        throw badRequest("Nenhum dado para atualizar.");
      }
      const validado = professionalSchema.partial().parse(dados);
      const profissional = await prisma.professional.update({
        where: { id: req.params.id as string },
        data: validado,
      });
      res.json(profissional);
    } catch (err) {
      next(err);
    }
  },
);

// DELETE /api/admin/profissionais/:id — só sem agendamentos; senão, desativar.
adminRouter.delete("/profissionais/:id", async (req, res, next) => {
  try {
    const total = await prisma.appointment.count({
      where: { professionalId: req.params.id as string },
    });
    if (total > 0) {
      throw conflict(
        "Este profissional tem agendamentos registrados e não pode ser excluído. Desative-o em vez disso.",
      );
    }
    await prisma.professional.delete({ where: { id: req.params.id as string } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Configurações (admin) — Settings upsert (registro único)
// ---------------------------------------------------------------------------

const settingsSchema = z.object({
  nomeBarbearia: z.string().max(120).nullable().optional(),
  endereco: z.string().max(300).nullable().optional(),
  whatsapp: z.string().max(30).nullable().optional(),
  instagram: z.string().max(120).nullable().optional(),
  googleMapsUrl: z.string().url("URL do Google Maps inválida.").nullable().optional(),
});

adminRouter.get("/configuracoes", async (_req, res, next) => {
  try {
    const settings = await prisma.settings.findUnique({ where: { id: "unico" } });
    res.json(settings ?? {});
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  "/configuracoes",
  validateBody(settingsSchema),
  async (req, res, next) => {
    try {
      const dados = req.body as z.infer<typeof settingsSchema>;
      const settings = await prisma.settings.upsert({
        where: { id: "unico" },
        update: dados,
        create: { id: "unico", ...dados },
      });
      res.json(settings);
    } catch (err) {
      next(err);
    }
  },
);

export type { AuthedRequest };

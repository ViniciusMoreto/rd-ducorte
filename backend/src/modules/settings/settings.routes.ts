import { Router } from "express";
import { prisma } from "../../config/prisma.js";

export const settingsRouter = Router();

// GET /api/configuracoes — público, só os campos exibidos no site.
// (O CRUD completo continua em /api/admin/configuracoes, restrito ao admin.)
settingsRouter.get("/", async (_req, res, next) => {
  try {
    const settings = await prisma.settings.findUnique({ where: { id: "unico" } });
    res.json({
      nomeBarbearia: settings?.nomeBarbearia ?? null,
      endereco: settings?.endereco ?? null,
      whatsapp: settings?.whatsapp ?? null,
      instagram: settings?.instagram ?? null,
      googleMapsUrl: settings?.googleMapsUrl ?? null,
    });
  } catch (err) {
    next(err);
  }
});

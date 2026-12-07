import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate, type AuthedRequest } from "../../middlewares/auth.js";
import { emailLimiter } from "../../middlewares/rateLimit.js";
import { validateBody } from "../../middlewares/validate.js";
import { badRequest, notFound } from "../../utils/errors.js";
import {
  confirmarTrocaEmail,
  paraPublico,
  solicitarTrocaEmail,
  trocarSenha,
} from "../auth/auth.service.js";

export const usersRouter = Router();

// Todas as rotas de perfil exigem login.
usersRouter.use(authenticate);

const perfilSchema = z.object({
  nome: z.string().min(2, "Informe seu nome.").max(120).optional(),
  telefone: z.string().min(8, "Telefone inválido.").max(20).nullable().optional(),
});

const senhaSchema = z
  .object({
    senhaAtual: z.string().min(1, "Informe a senha atual."),
    novaSenha: z.string().min(8, "A nova senha deve ter ao menos 8 caracteres."),
    confirmarSenha: z.string(),
  })
  .refine((d) => d.novaSenha === d.confirmarSenha, {
    message: "As senhas não coincidem.",
    path: ["confirmarSenha"],
  });

const trocarEmailSchema = z.object({
  novoEmail: z.string().email("Informe um e-mail válido.").toLowerCase().trim(),
});

// GET /api/users/meu-perfil
usersRouter.get("/meu-perfil", async (req, res, next) => {
  try {
    const usuario = await prisma.user.findUnique({
      where: { id: (req as AuthedRequest).usuario!.id },
    });
    if (!usuario) throw notFound("Usuário não encontrado.");
    res.json(paraPublico(usuario));
  } catch (err) {
    next(err);
  }
});

// PATCH /api/users/meu-perfil — nome e telefone (e-mail tem fluxo próprio)
usersRouter.patch("/meu-perfil", validateBody(perfilSchema), async (req, res, next) => {
  try {
    const dados = req.body as z.infer<typeof perfilSchema>;
    if (Object.keys(dados).length === 0) {
      throw badRequest("Nenhum dado para atualizar.");
    }
    const usuario = await prisma.user.update({
      where: { id: (req as AuthedRequest).usuario!.id },
      data: dados,
    });
    res.json(paraPublico(usuario));
  } catch (err) {
    next(err);
  }
});

// PATCH /api/users/meu-perfil/senha — senha atual obrigatória
usersRouter.patch("/meu-perfil/senha", validateBody(senhaSchema), async (req, res, next) => {
  try {
    const { senhaAtual, novaSenha } = req.body as z.infer<typeof senhaSchema>;
    await trocarSenha((req as AuthedRequest).usuario!.id, senhaAtual, novaSenha);
    res.json({ mensagem: "Senha alterada com sucesso." });
  } catch (err) {
    next(err);
  }
});

// POST /api/users/meu-perfil/trocar-email — envia token ao novo e-mail
usersRouter.post(
  "/meu-perfil/trocar-email",
  emailLimiter,
  validateBody(trocarEmailSchema),
  async (req, res, next) => {
    try {
      const { novoEmail } = req.body as z.infer<typeof trocarEmailSchema>;
      const resultado = await solicitarTrocaEmail(
        (req as AuthedRequest).usuario!.id,
        novoEmail,
      );
      res.json(resultado);
    } catch (err) {
      next(err);
    }
  },
);

// POST /api/users/meu-perfil/confirmar-email — confirma a troca com o token
usersRouter.post(
  "/meu-perfil/confirmar-email",
  validateBody(z.object({ token: z.string().min(1, "Token inválido.") })),
  async (req, res, next) => {
    try {
      const usuario = await confirmarTrocaEmail(
        (req.body as { token: string }).token,
      );
      res.json({ mensagem: "E-mail confirmado com sucesso.", usuario });
    } catch (err) {
      next(err);
    }
  },
);

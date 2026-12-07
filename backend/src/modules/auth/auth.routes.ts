import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate, type AuthedRequest } from "../../middlewares/auth.js";
import { emailLimiter, loginLimiter } from "../../middlewares/rateLimit.js";
import { validateBody } from "../../middlewares/validate.js";
import {
  cadastrar,
  confirmarTrocaEmail,
  login,
  redefinirSenha,
  setupPrimeiroAdmin,
  setupStatus,
  solicitarResetSenha,
} from "./auth.service.js";

export const authRouter = Router();

const emailSchema = z.string().email("Informe um e-mail válido.").toLowerCase().trim();
const senhaSchema = z.string().min(8, "A senha deve ter ao menos 8 caracteres.");

const cadastroSchema = z
  .object({
    nome: z.string().min(2, "Informe seu nome.").max(120),
    email: emailSchema,
    telefone: z.string().min(8, "Telefone inválido.").max(20).optional(),
    senha: senhaSchema,
    confirmarSenha: z.string(),
  })
  .refine((d) => d.senha === d.confirmarSenha, {
    message: "As senhas não coincidem.",
    path: ["confirmarSenha"],
  });

const loginSchema = z.object({
  email: emailSchema,
  senha: z.string().min(1, "Informe a senha."),
});

const setupSchema = z
  .object({
    nome: z.string().min(2, "Informe o nome.").max(120),
    email: emailSchema,
    telefone: z.string().min(8, "Telefone inválido.").max(20).optional(),
    senha: senhaSchema,
    confirmarSenha: z.string(),
  })
  .refine((d) => d.senha === d.confirmarSenha, {
    message: "As senhas não coincidem.",
    path: ["confirmarSenha"],
  });

const resetSolicitarSchema = z.object({ email: emailSchema });

const resetRedefinirSchema = z
  .object({
    token: z.string().min(1, "Token inválido."),
    novaSenha: senhaSchema,
    confirmarSenha: z.string(),
  })
  .refine((d) => d.novaSenha === d.confirmarSenha, {
    message: "As senhas não coincidem.",
    path: ["confirmarSenha"],
  });

// POST /api/auth/cadastro
authRouter.post("/cadastro", validateBody(cadastroSchema), async (req, res, next) => {
  try {
    const { nome, email, telefone, senha } = req.body as z.infer<typeof cadastroSchema>;
    const resultado = await cadastrar({ nome, email, telefone, senha });
    res.status(201).json(resultado);
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
authRouter.post("/login", loginLimiter, validateBody(loginSchema), async (req, res, next) => {
  try {
    const { email, senha } = req.body as z.infer<typeof loginSchema>;
    const resultado = await login(email, senha);
    res.json(resultado);
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/setup-status -> { setupDone: boolean }
authRouter.get("/setup-status", async (_req, res, next) => {
  try {
    res.json(await setupStatus());
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/setup — cria o PRIMEIRO admin (403 se já existir)
authRouter.post("/setup", validateBody(setupSchema), async (req, res, next) => {
  try {
    const { nome, email, telefone, senha } = req.body as z.infer<typeof setupSchema>;
    const resultado = await setupPrimeiroAdmin({ nome, email, telefone, senha });
    res.status(201).json(resultado);
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/recuperar-senha — não revela se o e-mail existe
authRouter.post(
  "/recuperar-senha",
  emailLimiter,
  validateBody(resetSolicitarSchema),
  async (req, res, next) => {
    try {
      const { email } = req.body as z.infer<typeof resetSolicitarSchema>;
      const resultado = await solicitarResetSenha(email);
      res.json(resultado);
    } catch (err) {
      next(err);
    }
  },
);

// POST /api/auth/redefinir-senha
authRouter.post(
  "/redefinir-senha",
  validateBody(resetRedefinirSchema),
  async (req, res, next) => {
    try {
      const { token, novaSenha } = req.body as z.infer<typeof resetRedefinirSchema>;
      await redefinirSenha(token, novaSenha);
      res.json({ mensagem: "Senha redefinida com sucesso. Faça login com a nova senha." });
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/auth/confirmar-email?token=... — link clicado no e-mail de troca de e-mail
authRouter.get("/confirmar-email", async (req, res, next) => {
  try {
    const token = req.query.token;
    if (typeof token !== "string" || !token) {
      res.status(400).json({ erro: "Token inválido." });
      return;
    }
    const usuario = await confirmarTrocaEmail(token);
    res.json({ mensagem: "E-mail confirmado com sucesso.", usuario });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me — dados do usuário autenticado (atalho útil ao frontend)
authRouter.get("/me", authenticate, async (req, res, next) => {
  try {
    const usuario = await prisma.user.findUnique({
      where: { id: (req as AuthedRequest).usuario!.id },
      select: { id: true, nome: true, email: true, telefone: true, papel: true, ativo: true },
    });
    res.json(usuario);
  } catch (err) {
    next(err);
  }
});

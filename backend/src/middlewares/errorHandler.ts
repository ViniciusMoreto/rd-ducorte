import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/errors.js";

// Tratamento global de erros: sempre responde JSON em português,
// sem expor stack trace em produção.
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      erro: "Dados inválidos.",
      detalhes: err.issues.map((i) => ({
        campo: i.path.join(".") || "(corpo)",
        mensagem: i.message,
      })),
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.status).json({ erro: err.message });
    return;
  }

  // Erro do Prisma: violação de unicidade (ex.: e-mail já cadastrado).
  const code = (err as { code?: string })?.code;
  if (code === "P2002") {
    res.status(409).json({ erro: "Já existe um registro com esses dados." });
    return;
  }

  if (process.env.NODE_ENV !== "production") {
    console.error(err);
  }
  res.status(500).json({ erro: "Erro interno do servidor. Tente novamente mais tarde." });
}

// Rota 404 genérica para /api.
export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ erro: "Rota não encontrada." });
}

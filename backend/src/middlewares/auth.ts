import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { forbidden, unauthorized } from "../utils/errors.js";

export interface AuthPayload {
  sub: string; // id do usuário
  papel: "CLIENTE" | "ADMIN";
}

export interface AuthedRequest extends Request {
  usuario?: { id: string; papel: "CLIENTE" | "ADMIN" };
}

/** Verifica o JWT (header Authorization: Bearer <token>) e anexa req.usuario. */
export async function authenticate(
  req: AuthedRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      throw unauthorized("Token de autenticação não informado.");
    }
    const token = header.slice("Bearer ".length);
    let payload: AuthPayload;
    try {
      payload = jwt.verify(token, env.jwtSecret) as AuthPayload;
    } catch {
      throw unauthorized("Token inválido ou expirado. Faça login novamente.");
    }
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, papel: true, ativo: true },
    });
    if (!user || !user.ativo) {
      throw unauthorized("Usuário não encontrado ou desativado.");
    }
    req.usuario = { id: user.id, papel: user.papel };
    next();
  } catch (err) {
    next(err);
  }
}

/** Exige papel ADMIN. Deve vir depois de `authenticate`. */
export function requireAdmin(
  req: AuthedRequest,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.usuario) {
    next(unauthorized());
    return;
  }
  if (req.usuario.papel !== "ADMIN") {
    next(forbidden("Esta ação é restrita ao administrador."));
    return;
  }
  next();
}

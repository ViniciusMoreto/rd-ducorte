import { createHash, randomBytes } from "node:crypto";

/** Gera um token aleatório (para enviar ao usuário) e seu hash sha256 (para o banco). */
export function gerarToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("hex"); // 64 caracteres
  return { token, tokenHash: hashToken(token) };
}

/** Hash sha256 de um token — é o que fica persistido no banco. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

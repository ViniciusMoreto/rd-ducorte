// Erro de aplicação com status HTTP e mensagem em português.
// O middleware global (middlewares/errorHandler.ts) transforma em resposta JSON.
export class AppError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const badRequest = (msg: string) => new AppError(400, msg);
export const unauthorized = (msg = "Não autenticado.") => new AppError(401, msg);
export const forbidden = (msg = "Acesso negado.") => new AppError(403, msg);
export const notFound = (msg = "Recurso não encontrado.") => new AppError(404, msg);
export const conflict = (msg: string) => new AppError(409, msg);
export const unprocessable = (msg: string) => new AppError(422, msg);

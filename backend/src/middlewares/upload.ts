import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { badRequest } from "../utils/errors.js";

// Upload de foto do profissional (multer, disco local, até 5 MB, só imagens).
// ATENÇÃO: no plano free do Render o disco é efêmero — uploads somem a cada
// deploy/reinício. Para persistência definitiva, usar um storage externo (S3 etc.).
const __dirname = path.dirname(fileURLToPath(import.meta.url));
// src/middlewares -> backend/
export const UPLOADS_DIR = path.resolve(__dirname, "../../uploads");

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const nome = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
    cb(null, nome);
  },
});

function fileFilter(
  _req: Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback,
): void {
  if (!file.mimetype.startsWith("image/")) {
    cb(new Error("Apenas arquivos de imagem são permitidos."));
    return;
  }
  cb(null, true);
}

export const uploadFoto = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
}).single("foto");

/** Envolve o multer convertendo seus erros para mensagens em português. */
export function uploadFotoMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  uploadFoto(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
      next(badRequest("A foto deve ter no máximo 5 MB."));
      return;
    }
    if (err instanceof Error) {
      next(badRequest(err.message));
      return;
    }
    next();
  });
}

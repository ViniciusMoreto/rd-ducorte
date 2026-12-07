import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";

// Valida req.body contra um schema zod e substitui req.body pelo dado validado.
export function validateBody<T>(schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (err) {
      next(err);
    }
  };
}

// Valida req.query contra um schema zod e substitui req.query pelo dado validado.
// ATENÇÃO (Express 5): req.query é um getter somente-leitura; a atribuição
// direta (`req.query = ...`) lança TypeError. Por isso a propriedade é
// redefinida na instância com Object.defineProperty.
export function validateQuery<T>(schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req.query);
      Object.defineProperty(req, "query", {
        value: parsed,
        writable: true,
        configurable: true,
        enumerable: true,
      });
      next();
    } catch (err) {
      next(err);
    }
  };
}

// Valida req.params contra um schema zod.
// (Mesmo cuidado do validateQuery: redefine a propriedade em vez de atribuir.)
export function validateParams<T>(schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req.params);
      Object.defineProperty(req, "params", {
        value: parsed,
        writable: true,
        configurable: true,
        enumerable: true,
      });
      next();
    } catch (err) {
      next(err);
    }
  };
}

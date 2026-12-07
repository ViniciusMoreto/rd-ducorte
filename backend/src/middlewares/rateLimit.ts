import rateLimit from "express-rate-limit";

// Limite geral da API.
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { erro: "Muitas requisições. Tente novamente em alguns minutos." },
});

// Login mais restrito (proteção contra força bruta).
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    erro: "Muitas tentativas de login. Aguarde 15 minutos e tente novamente.",
  },
});

// Recuperação de senha / troca de e-mail: evita abuso do envio.
export const emailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { erro: "Muitas solicitações. Tente novamente mais tarde." },
});

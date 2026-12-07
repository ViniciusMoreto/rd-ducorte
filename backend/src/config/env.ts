import "dotenv/config";

// Configuração centralizada a partir das variáveis de ambiente.
// JWT_SECRET: em produção é OBRIGATÓRIO — sem ele o servidor nem sobe.
// Em desenvolvimento, usa-se um segredo local apenas para facilitar testes,
// com aviso explícito no log (nunca usar esse default em produção).
function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.trim().length > 0) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "JWT_SECRET não definido. Defina a variável de ambiente JWT_SECRET antes de iniciar o servidor em produção.",
    );
  }
  console.warn(
    "[AVISO] JWT_SECRET não definido — usando segredo de desenvolvimento. Defina JWT_SECRET antes de ir para produção.",
  );
  return "dev-only-secret-troque-em-producao";
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: Number(process.env.PORT ?? 3001),
  databaseUrl: process.env.DATABASE_URL ?? "",
  frontendUrl: process.env.FRONTEND_URL ?? "http://localhost:5173",
  jwtSecret: getJwtSecret(),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",
  smtp: {
    host: process.env.SMTP_HOST ?? "",
    port: Number(process.env.SMTP_PORT ?? 587),
    user: process.env.SMTP_USER ?? "",
    pass: process.env.SMTP_PASS ?? "",
    from: process.env.EMAIL_FROM ?? "noreply@rdducorte.com.br",
  },
  /** SMTP configurado quando há host + usuário + senha. */
  get smtpConfigurado(): boolean {
    return Boolean(this.smtp.host && this.smtp.user && this.smtp.pass);
  },
};

if (!env.databaseUrl) {
  console.warn("[AVISO] DATABASE_URL não definido — o Prisma vai falhar ao conectar.");
}

import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { apiLimiter } from "./middlewares/rateLimit.js";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import { appointmentsRouter } from "./modules/appointments/appointments.routes.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { professionalsRouter } from "./modules/professionals/professionals.routes.js";
import { schedulesRouter } from "./modules/schedules/schedules.routes.js";
import { servicesRouter } from "./modules/services/services.routes.js";
import { settingsRouter } from "./modules/settings/settings.routes.js";
import { usersRouter } from "./modules/users/users.routes.js";

export const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Segurança básica
app.use(helmet());

// CORS: FRONTEND_URL (e localhost em dev)
const allowedOrigins = [
  env.frontendUrl,
  "http://localhost:3000",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true); // requisições sem Origin (curl, apps)
      if (allowedOrigins.includes(origin)) return cb(null, true);
      return cb(new Error("Origem não permitida pelo CORS."));
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// Fotos dos profissionais (uploads em disco — efêmeros no Render free).
app.use("/uploads", express.static(path.resolve(__dirname, "../uploads")));

// Rate limiting geral
app.use("/api", apiLimiter);

// Saúde da API + banco (sem dados sensíveis)
app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok" });
  } catch {
    res.status(503).json({ status: "erro", erro: "Banco de dados indisponível." });
  }
});

app.use("/api/auth", authRouter);
app.use("/api/users", usersRouter);
app.use("/api/services", servicesRouter);
app.use("/api/professionals", professionalsRouter);
app.use("/api/schedules", schedulesRouter);
app.use("/api/appointments", appointmentsRouter);
app.use("/api/admin", adminRouter);
app.use("/api/configuracoes", settingsRouter);

app.use("/api", notFoundHandler);
app.use(errorHandler);

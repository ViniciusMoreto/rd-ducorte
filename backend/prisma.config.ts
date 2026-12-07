// Configuração do Prisma (Prisma 6): aponta o schema e o seed.
// Substitui a chave "prisma" do package.json (deprecada no Prisma 6.19+).
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
});

# RD DuCorte — Barbearia (Piracicaba/SP)

Sistema de agendamento online da barbearia RD DuCorte: site público com
serviços, profissionais e agendamento, área do cliente e painel do
administrador. Backend em Express + Prisma 6 + PostgreSQL; frontend em React
18 + Vite + TypeScript.

> **Preços em centavos.** O banco guarda `precoCentavos` (Int) para evitar
> erro de ponto flutuante (R$ 35,00 = `3500`). O frontend converte para reais
> na borda da API (`src/services/api.ts`).

## Requisitos

| Item | Versão |
| --- | --- |
| Node.js | 20 ou superior |
| npm | 9 ou superior |
| PostgreSQL | 15 ou superior (local, Neon ou Render) |
| Conta na Vercel | deploy do frontend |
| Conta no Render | deploy do backend |

## Estrutura de pastas

```
rd-ducorte-codigo/
├── README.md
├── .gitignore
├── backend/
│   ├── package.json            # scripts: dev, build, start, test, db:seed
│   ├── prisma/
│   │   ├── schema.prisma       # modelos + enums (preço em centavos)
│   │   ├── seed.ts             # 11 serviços, profissional, expediente, almoço
│   │   └── migrations/0001_init/migration.sql
│   ├── prisma.config.ts
│   ├── src/
│   │   ├── server.ts           # só sobe o servidor (escuta a porta)
│   │   ├── app.ts              # app Express (usado também nos testes)
│   │   ├── config/             # env, prisma, mailer
│   │   ├── middlewares/        # auth, validate, rateLimit, upload, errorHandler
│   │   └── modules/
│   │       ├── admin/          # dashboard, agendamentos, clientes, serviços,
│   │       │                   # profissionais, configurações
│   │       ├── appointments/   # criar/listar/cancelar (cliente)
│   │       ├── auth/           # cadastro, login, setup, reset de senha
│   │       ├── professionals/  # leitura pública
│   │       ├── schedules/      # disponibilidade + CRUD de horários/pausas/bloqueios
│   │       ├── services/       # leitura pública
│   │       ├── settings/       # GET /api/configuracoes (público)
│   │       └── users/          # meu-perfil, senha, troca de e-mail
│   └── uploads/                # fotos dos profissionais (disco efêmero no Render)
└── frontend/
    ├── package.json            # scripts: dev, build, preview, typecheck
    ├── vercel.json             # rewrites SPA -> /index.html
    ├── vite.config.ts
    └── src/
        ├── services/api.ts     # axios + normalização do contrato (ver abaixo)
        ├── contexts/           # AuthContext, ToastContext
        ├── pages/              # Home, Agendar, Login, Cadastro, Setup, MeuPerfil...
        └── pages/admin/        # Dashboard, Agendamentos, Clientes, Servicos,
                                # Profissionais, Horarios, Configuracoes
```

## Instalação

### Linux / macOS

```bash
cd backend && npm install
cd ../frontend && npm install
```

### Windows (PowerShell)

```powershell
cd backend; npm install
cd ..\frontend; npm install
```

> **Problema conhecido — Prisma atrás de proxy:** o `postinstall` do Prisma
> baixa os binários de `binaries.prisma.sh` e pode falhar com `ECONNRESET`
> quando o Node faz o download através de proxy. Contorno (nesta VM):
>
> ```bash
> cd backend
> npm install --ignore-scripts
> # Baixar os binários com curl para node_modules/@prisma/engines e para o
> # cache ~/.cache/prisma/master/<commit>/<plataforma>/ (ver backend/TESTES.md
> # e o histórico do projeto). Depois:
> npx prisma generate
> ```
>
> No Render o `npm install` funciona normalmente (sem esse proxy).

## Configuração

### Backend — `backend/.env` (copie de `backend/.env.example`)

```env
# PostgreSQL (Neon, Render ou local). O Render usa a string do Neon.
DATABASE_URL=postgresql://usuario:senha@host:5432/rd_ducorte?sslmode=require
DIRECT_URL=postgresql://usuario:senha@host:5432/rd_ducorte?sslmode=require

# JWT — gere um segredo forte (openssl rand -base64 48). Obrigatório em produção.
JWT_SECRET=troque-por-um-segredo-forte
JWT_EXPIRES_IN=7d

# Frontend (CORS) — em produção, a URL da Vercel.
FRONTEND_URL=http://localhost:5173

# SMTP (opcional). Sem SMTP, o backend NÃO simula envio: registra o link de
# recuperação/troca de e-mail no log do servidor e avisa na resposta.
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
EMAIL_FROM=noreply@rdducorte.com.br

NODE_ENV=development
PORT=3001
```

> Sem `JWT_SECRET` em desenvolvimento o backend usa um segredo local e avisa
> no log. **Em produção (`NODE_ENV=production`) ele se recusa a subir sem
> `JWT_SECRET`.** O schema exige `DATABASE_URL` e `DIRECT_URL`.

### Frontend — `frontend/.env` (copie de `frontend/.env.example`)

```env
# URL pública da API (sem barra no final e sem /api).
# Local: http://localhost:3001 — Produção: https://<seu-backend>.onrender.com
VITE_API_URL=http://localhost:3001
```

Sem `VITE_API_URL` o frontend usa `/api` (mesma origem — útil com proxy).

### Neon (banco recomendado, plano free)

1. Crie o projeto no [Neon](https://neon.tech) (PostgreSQL 18, região
   `us-east-1` ou a mais próxima).
2. Copie a **connection string** (com `sslmode=require`) para `DATABASE_URL`
   e a **direct connection string** para `DIRECT_URL`.
3. Rode as migrations + seed (abaixo) apontando para o Neon.
4. No Render, configure as mesmas variáveis no serviço do backend.

O plano free do Neon não tem data de expiração (100 CU-hours/mês/projeto,
1 GB de armazenamento; o compute pausa após 5 min sem uso e retoma sozinho).

## Prisma — migrations e seed

```bash
cd backend
npx prisma validate        # valida o schema (precisa de DATABASE_URL/DIRECT_URL no env)
npx prisma generate        # gera o Prisma Client
npx prisma migrate deploy  # aplica as migrations (produção / Render)
npx prisma migrate dev     # cria migration nova (só em desenvolvimento)
npm run db:seed            # seed inicial (idempotente, pode rodar de novo)
```

**Seed inicial** (`prisma/seed.ts`, sem nenhum dado fictício de cliente ou
agendamento):

- 11 serviços com preço em centavos e duração (Corte Normal R$ 35/30 min,
  Navalhado R$ 40/45 min, Pezinho, Barba, Barba Pigmentada, Pigmentação,
  Sobrancelha, Luzes, Nevou, Gel, Pacote mensal).
- Profissional **Ronald Christyan**.
- Expediente padrão Ter–Sáb 09:00–19:00 (Domingo e Segunda fechados).
- Pausa de almoço 12:30–13:30 todos os dias.
- Configurações com `nomeBarbearia: "RD DuCorte"`.

## Execução local

```bash
# Terminal 1 — backend (http://localhost:3001)
cd backend && npm run dev

# Terminal 2 — frontend (http://localhost:5173)
cd frontend && npm run dev
```

Build de produção:

```bash
cd backend && npm run build && npm start
cd ../frontend && npm run build && npm run preview
```

## Criação do primeiro administrador

Não existe credencial fixa no código. O primeiro acesso cria o admin:

1. Com o banco migrado, abra `http://localhost:5173/setup`
   (ou `https://<seu-frontend>/setup`).
2. A página consulta `GET /api/auth/setup-status` → `{ setupDone: false }`
   e exibe o formulário; se já existir um admin, redireciona para `/login`.
3. Preencha nome, e-mail, telefone e senha (mín. 8 caracteres, com letra e
   número). `POST /api/auth/setup` cria o usuário com papel `ADMIN` e
   devolve `{ token, usuario }`.
4. Uma segunda chamada a `POST /api/auth/setup` responde **403**.

Depois disso, o login é sempre por e-mail/senha em `/login`.

## Deploy

### Frontend — Vercel

1. Importe o repositório na Vercel com **Root Directory `frontend`**.
2. Build Command: `npm run build` · Output Directory: `dist`.
3. Variável de ambiente: `VITE_API_URL=https://<seu-backend>.onrender.com`
   (sem barra no final, sem `/api`).
4. O `frontend/vercel.json` já contém o rewrite SPA (`/(.*)` →
   `/index.html`); sem ele, o acesso direto a `/login`, `/agendar` etc.
   retorna 404.

### Backend — Render

1. Crie um **Web Service** com Root Directory `backend`.
2. **Build Command:**
   `npm install --include=dev && npx prisma generate && npm run build`
   (o `--include=dev` é necessário porque `prisma` e `typescript` são
   devDependencies).
3. **Start Command:** `npx prisma migrate deploy && npm start`
4. Variáveis de ambiente: `DATABASE_URL`, `DIRECT_URL` (Neon),
   `JWT_SECRET`, `FRONTEND_URL=https://<seu-frontend>.vercel.app`,
   `SMTP_*` (opcional), `NODE_ENV=production`. A `PORT` é definida pelo
   Render automaticamente.
5. Health check: `GET /api/health` → `{ "status": "ok" }` (503 sem banco).

> **Uploads efêmeros:** as fotos dos profissionais ficam em `backend/uploads/`
> no disco do Render free e **somem a cada deploy/reinício**. Para
> persistência definitiva, use um storage externo (ex.: S3/Cloudinary).

### CORS

O backend só aceita `FRONTEND_URL` + `http://localhost:3000`,
`http://localhost:5173` e `http://127.0.0.1:5173`. Requisições sem `Origin`
(curl, apps) passam. Outra origem recebe erro de CORS.

### SMTP

Com `SMTP_HOST` + `SMTP_USER` + `SMTP_PASS` configurados, o backend envia
e-mails de recuperação de senha e confirmação de troca de e-mail. Sem SMTP,
o link é registrado no log do servidor e a resposta informa
`emailConfigurado: false` — nenhum e-mail é simulado como enviado.

## Endpoints principais

Base: `/api`. Respostas de erro: `{ "erro": "mensagem em português" }`
(400 de validação inclui `detalhes` por campo).

| Método | Rota | Acesso | Descrição |
| --- | --- | --- | --- |
| GET | `/api/health` | público | `{ status: "ok" }` ou 503 |
| GET | `/api/auth/setup-status` | público | `{ setupDone: boolean }` |
| POST | `/api/auth/setup` | público (1x) | cria o primeiro ADMIN |
| POST | `/api/auth/cadastro` | público | cria conta CLIENTE |
| POST | `/api/auth/login` | público | `{ token, usuario }` |
| POST | `/api/auth/recuperar-senha` | público | envia link (ou loga sem SMTP) |
| POST | `/api/auth/redefinir-senha` | público | `{ token, novaSenha, confirmarSenha }` |
| GET | `/api/auth/confirmar-email?token=` | público | confirma troca de e-mail |
| GET | `/api/auth/me` | autenticado | dados do usuário |
| GET | `/api/services` | público | só serviços ativos |
| GET | `/api/professionals` | público | só profissionais ativos |
| GET | `/api/configuracoes` | público | campos públicos da barbearia |
| GET | `/api/schedules/disponibilidade?professionalId&serviceId&data` | público | `{ data, duracaoMin, slots, fechado }` |
| GET | `/api/schedules/horarios-publicos` | público | expediente padrão (Ter–Sáb) |
| GET | `/api/users/meu-perfil` | autenticado | perfil |
| PATCH | `/api/users/meu-perfil` | autenticado | nome/telefone |
| PATCH | `/api/users/meu-perfil/senha` | autenticado | `{ senhaAtual, novaSenha, confirmarSenha }` |
| POST | `/api/users/meu-perfil/trocar-email` | autenticado | envia token ao novo e-mail |
| GET | `/api/appointments` | autenticado | próprios agendamentos |
| POST | `/api/appointments` | autenticado | `{ professionalId, serviceId, data, hora }` |
| PATCH | `/api/appointments/:id/cancelar` | autenticado | até 3h antes |
| GET | `/api/admin/dashboard?inicio&fim` | ADMIN | totais, porStatus, receita, próximos |
| GET | `/api/admin/agendamentos?status&professionalId&data&clienteId&busca` | ADMIN | lista com filtros |
| PATCH | `/api/admin/agendamentos/:id` | ADMIN | `{ status }` |
| GET/POST/PATCH/DELETE | `/api/admin/clientes[/:id]` | ADMIN | clientes + histórico |
| GET/POST/PATCH/DELETE | `/api/admin/servicos[/:id]` | ADMIN | `precoCentavos`, `duracaoMin` |
| GET/POST/PATCH/DELETE | `/api/admin/profissionais[/:id]` | ADMIN | multipart, campo `foto` (5 MB) |
| GET/POST/PATCH/DELETE | `/api/schedules/horarios[/:id]` | ADMIN | expediente por dia da semana |
| GET/POST/PATCH/DELETE | `/api/schedules/pausas[/:id]` | ADMIN | pausas fixas (almoço etc.) |
| GET/POST/PATCH/DELETE | `/api/schedules/bloqueios[/:id]` | ADMIN | bloqueios pontuais (ISO UTC) |
| GET/PATCH | `/api/admin/configuracoes` | ADMIN | dados da barbearia |

## Contrato frontend ↔ backend

O frontend trabalha com **preço em reais**, **status em português**
(`PENDENTE/CONFIRMADO/REJEITADO/CANCELADO`) e relações em português
(`cliente/profissional/servico`); o backend trabalha com **preço em
centavos**, **status em inglês** (`PENDING/CONFIRMED/REJECTED/CANCELLED`) e
relações em inglês (`user/professional/service`). A conversão vive só em
`frontend/src/services/api.ts` (normalizadores + mapas `STATUS_EN_TO_PT` /
`STATUS_PT_TO_EN`). As telas nunca veem o formato do banco.

Detalhes reconciliados (ver `backend/TESTES.md`):

- Auth: o backend exige `confirmarSenha` (não `confirmacaoSenha`).
- Agendamento: `POST /api/appointments` recebe `{ data: "AAAA-MM-DD", hora: "HH:MM" }`
  (não `dataHora` ISO); listagem é `GET /api/appointments` (não `/meus`);
  cancelamento é `PATCH /api/appointments/:id/cancelar` (não `DELETE`).
- Perfil: senha em `PATCH /api/users/meu-perfil/senha`, troca de e-mail em
  `POST /api/users/meu-perfil/trocar-email`.
- Horários/pausas/bloqueios vivem em `/api/schedules/*` (admin); o público
  usa `GET /api/schedules/horarios-publicos` e `GET /api/configuracoes`.
- Dashboard: o backend devolve `{ totais, porStatus, receitaEstimadaCentavos,
  proximosAgendamentos, servicosMaisSolicitados }`; o frontend normaliza para
  os campos planos do `DashboardData` (receita em reais).
- Não existe status `CONCLUIDO`: o enum é só
  `PENDING/CONFIRMED/REJECTED/CANCELLED`. Um atendimento confirmado permanece
  `CONFIRMADO`.

## Regras de negócio

- **Disponibilidade** (`backend/src/modules/schedules/availability.ts`,
  pura e testada): slots de 15 em 15 min; o serviço precisa caber inteiro
  antes do fechamento e antes de qualquer pausa, bloqueio ou agendamento
  (ex.: Navalhado, 45 min, às 09:00 ocupa 09:00–09:45 e bloqueia 09:15 e
  09:30); almoço 12:30–13:30 bloqueado; data passada rejeitada; sem jornada
  no dia = fechado (Domingo e Segunda, por padrão).
- **Reserva simultânea:** a criação roda dentro de uma transação Prisma e
  re-checa a disponibilidade **dentro** dela, com os agendamentos mais
  recentes — dois clientes no mesmo slot: o segundo recebe 400
  ("Este horário não está mais disponível.").
- **Cancelamento pelo cliente:** só os próprios agendamentos e até **3 horas
  antes** do horário (`PATCH /api/appointments/:id/cancelar`); dentro de 3h
  responde 403. O admin pode cancelar qualquer agendamento, a qualquer
  momento, em `/api/admin/agendamentos/:id`.
- **Snapshot de preço:** o agendamento guarda `precoCentavos` e
  `nomeServicoSnapshot` do momento da reserva; mudar o preço/nome do serviço
  depois não altera agendamentos existentes.
- **Status inicial** de um agendamento é `PENDING`; o admin confirma
  (`CONFIRMED`) ou recusa (`REJECTED`).
- **Exclusões protegidas:** cliente, serviço ou profissional com
  agendamentos não pode ser excluído (409) — desative-o em vez disso.
- **Senha:** mínimo 8 caracteres, com letra e número. Tokens de reset e de
  troca de e-mail são guardados só como hash SHA-256, nunca em claro.

## Testes

```bash
cd backend
npm test              # unidade + contrato (não precisa de banco; 29 testes)
npm run test:integracao  # fim a fim (precisa de PostgreSQL migrado; 7 testes)
npm run test:todos    # todos os arquivos *.test.ts (36 testes)
```

Detalhes e resultados em [`backend/TESTES.md`](backend/TESTES.md).

## Licença

Projeto privado da barbearia RD DuCorte.

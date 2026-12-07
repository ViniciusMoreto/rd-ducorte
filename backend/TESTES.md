# Testes — RD DuCorte (backend)

## Como rodar

```bash
cd backend
npm test                 # unidade + contrato (NÃO precisa de banco)
npm run test:integracao  # fim a fim (precisa de PostgreSQL migrado)
npm run test:todos       # todos os arquivos *.test.ts
```

Os testes usam o runner nativo do Node (`node:test`) via `tsx`. Não há
dependência de `supertest`: os testes HTTP sobem o app Express real
(`src/app.ts`) numa porta efêmera e usam `fetch`.

## Resultados

Última execução completa: **2026-12-07, contra PostgreSQL 16 local
(migrado + seed)** — **36 testes, 36 passaram, 0 falharam**.

| Arquivo | Testes | Passaram | Falharam |
| --- | --- | --- | --- |
| `src/modules/schedules/availability.test.ts` | 11 | 11 | 0 |
| `src/modules/appointments/cancelamento.test.ts` | 4 | 4 | 0 |
| `src/test/contrato.test.ts` | 14 | 14 | 0 |
| `src/test/integracao.test.ts` | 7 | 7 | 0 |
| **Total (`npm run test:todos`)** | **36** | **36** | **0** |

Sem PostgreSQL disponível, `npm test` roda os 29 testes que não precisam
de banco e `test:integracao` pula os 7 casos (`skip`).

## Disponibilidade — `availability.test.ts` (11)

Lógica pura de `calcularSlots` (`src/modules/schedules/availability.ts`),
sem banco e sem data atual:

1. Formata `HH:MM` com zero à esquerda.
2. Intervalos que só se tocam na borda não se sobrepõem.
3. Gera slots de 15 em 15 min dentro da jornada (último 18:30 p/ 30 min).
4. **Navalhado (45 min) às 09:00 bloqueia 09:15 e 09:30** (primeiro livre: 09:45).
5. **Almoço 12:30–13:30 bloqueado** (12:00 cabe; 12:15–13:15 não; 13:30 livre).
6. **Data passada rejeitada** (`agoraMin`): só slots depois de agora.
7. **Fora do expediente rejeitado**: sem jornada = sem slots.
8. **Serviço que não cabe antes do fechamento rejeitado** (90 min → último 17:30).
9. Serviço mais longo que a jornada não tem slots.
10. Bloqueio pontual (folga 15:00–17:00) remove os slots do intervalo.
11. **Reserva simultânea simulada**: o 2º create re-calcula os slots incluindo
    o agendamento do 1º e perde 09:00/09:15/09:30 (é a mesma re-checagem que
    `criarAgendamento` faz **dentro** da transação Prisma).

## Cancelamento (regra das 3h) — `cancelamento.test.ts` (4)

Regra pura `podeCancelarAgendamento` (`src/modules/appointments/appointments.service.ts`):

1. Permite cancelar com mais de 3h de antecedência.
2. Permite cancelar com exatamente 3h de antecedência.
3. Nega cancelar com menos de 3h de antecedência.
4. Nega cancelar um agendamento que já passou.

## Contrato das rotas — `contrato.test.ts` (14)

HTTP real contra o app, sem dados no banco. Casos que precisam do banco
detectam a disponibilidade via `GET /api/health` e ajustam a expectativa
(200 com banco / 500-503 sem banco):

- Saúde e rotas inexistentes (2): `/api/health` responde 200 ou 503;
  rota inexistente responde 404 `{ erro: "Rota não encontrada." }`.
- Auth — validação antes do banco (5): login com e-mail inválido → 400;
  cadastro com senhas diferentes → 400; cadastro com `confirmarSenha`
  ausente → 400 (o nome antigo `confirmacaoSenha` é ignorado pelo zod);
  setup com corpo inválido → 400; `setup-status` responde `{ setupDone }`
  com banco (500 sem banco).
- Autenticação e autorização (5): `/api/admin/dashboard` sem token → 401;
  com token inválido → 401; `POST /api/appointments` sem token → 401;
  `/api/users/meu-perfil` sem token → 401; `requireAdmin` direto:
  CLIENTE → 403, ADMIN → passa, sem usuário → 401.
- Disponibilidade — validação antes do banco (2): sem parâmetros → 400;
  data inválida → 400.

## Integração — `integracao.test.ts` (7, com banco: 7 passaram)

Fluxo fim a fim com PostgreSQL migrado. **Sem banco, os 7 casos são
pulados (`skip`)** — o arquivo detecta a indisponibilidade com
`prisma.$queryRaw('SELECT 1')` antes de subir o servidor.

Com banco, cobre: login (cliente + admin), disponibilidade com 09:00 livre,
criar agendamento válido → 201 com snapshot (`precoCentavos: 4000`,
`nomeServicoSnapshot`, `duracaoMin: 45`, status `PENDING`), criar no horário
ocupado → 400, CLIENTE em `/api/admin/dashboard` → 403, ADMIN no dashboard
→ 200 com o formato do contrato (`totais`, `receitaEstimadaCentavos`,
`proximosAgendamentos`, `servicosMaisSolicitados`) e cancelamento < 3h → 403
/ > 3h → 200. Os registros criados usam sufixo único e são removidos no
`after` — não poluem o banco.

```bash
# Exemplo (banco local migrado + seed não obrigatório):
DATABASE_URL=postgresql://usuario:senha@localhost:5432/rd_ducorte \
DIRECT_URL=postgresql://usuario:senha@localhost:5432/rd_ducorte \
npm run test:integracao
```

## O que NÃO foi testado aqui (limitações)

- **Banco real Neon / deploy:** os testes de integração rodaram contra
  PostgreSQL 16 local (migrado + seed). O fluxo contra o Neon e após o
  deploy no Render ainda precisa ser validado em produção.
- **SMTP real:** sem servidor SMTP configurado, o envio de e-mail não foi
  testado — o código registra o link no log e responde
  `emailConfigurado: false` (ver `src/config/mailer.ts`).
- **Upload de foto:** o multer (5 MB, só imagens) não foi exercitado por
  teste automatizado; validar manualmente no painel do admin.
- **Concorrência real no banco:** a proteção é a re-checagem dentro da
  transação Prisma (teste 11 de disponibilidade simula a lógica); duas
  transações concorrentes de verdade só são observáveis com PostgreSQL.
  Em produção com alto volume, o ideal seria complementar com lock
  pessimista (`SELECT ... FOR UPDATE` ou advisory lock).

## Bug encontrado e corrigido pelos testes de integração

`src/middlewares/validate.ts` fazia `req.query = schema.parse(req.query)`.
No **Express 5, `req.query` é um getter somente-leitura**: com parâmetros
válidos a atribuição lançava
`TypeError: Cannot set property query of #<IncomingMessage> which has only
a getter` e a rota respondia **500**. Isso quebrava `GET
/api/schedules/disponibilidade`, `GET /api/admin/dashboard` e `GET
/api/admin/agendamentos` com qualquer query válida (os testes sem banco não
viam o bug porque, com query inválida, o `parse` lança antes da atribuição
e a resposta 400 saía correta). Corrigido com `Object.defineProperty` na
instância (mesmo cuidado aplicado a `validateParams`, que não é usado
hoje). Após a correção, os 7 testes de integração passaram.

# Aivacol · Plataforma de Gestão de Frota

Backend REST para gerenciamento de frota veicular — teste técnico Pleno/Sênior.

## Stack

| Tecnologia | Versão |
|---|---|
| Node.js | 20+ |
| NestJS | 11+ |
| TypeORM | 1.x |
| SQL Server | 2022 |
| Redis | 7 (ioredis) |
| MongoDB | 7 (Mongoose, auditoria) |
| Jest | 30+ |

---

## Como rodar

**Pré-requisitos:** Docker + Docker Compose · Node.js 20+

```bash
git clone https://github.com/Dias-D/info-aivacol.git
cd info-aivacol
cp .env.example .env
```

> Defina `DB_PASSWORD` no `.env` — a senha do SQL Server precisa atender à
> política de complexidade (mín. 8 caracteres com maiúscula, minúscula, dígito e
> símbolo). Credenciais do seed: `aivacol` / `Aivacol@2024`.

### Opção A · Tudo em um comando (recomendado)

```bash
docker compose up --build
```

Sobe **SQL Server + Redis + MongoDB + a API**. A própria API faz o **bootstrap
idempotente** no start (cria o banco, aplica as migrations e roda o seed do
`aivacol`) — **sem passos manuais**. Depois:

```bash
curl http://localhost:3000/health   # → {"status":"ok","database":"connected"}
npm run smoke                       # validação HTTP (login, CRUDs, cache)
```

### Opção B · Desenvolvimento (app no host, hot-reload)

Para iterar com recarga automática, suba **só a infra** no Docker e a app no host:

```bash
npm install
docker compose up -d sqlserver redis mongo   # apenas a infra
npm run db:setup                             # db:create + migrations + seed
npm run start:dev
```

> Build, modo de produção e mais detalhes em [`DOCKER.md`](./DOCKER.md).

---

## Documentação interativa (Swagger)

Com a app no ar, a UI OpenAPI fica em **`http://localhost:3000/docs`** — explore
e **teste todas as rotas** pelo navegador:

1. `POST /auth/login` com `aivacol` / `Aivacol@2024` → copie o `access_token`.
2. Clique em **Authorize** (topo) e cole o token.
3. Teste as rotas protegidas (models, vehicles, brands) direto da página.

A especificação crua fica em `/docs-json`. Os schemas (DTOs com suas validações)
são gerados automaticamente a partir do código.

> Para uma validação guiada pela ótica do **usuário** (caminho feliz + erros),
> siga o [`ROTEIRO-TESTES.md`](./ROTEIRO-TESTES.md) clicando pelo Swagger.

---

## Scripts

| Script | Descrição |
|---|---|
| `npm run start:dev` | Inicia em modo watch |
| `npm run start:prod` | Inicia a partir do build |
| `npm run build` | Compila TypeScript |
| `npm run migration:run` | Executa migrations pendentes |
| `npm run migration:generate -- src/database/migrations/Nome` | Gera migration |
| `npm run migration:revert` | Reverte última migration |
| `npm run db:create` | Cria o banco se não existir |
| `npm run db:setup` | `db:create` + `migration:run` + `seed` (bootstrap completo) |
| `npm run seed` | Cria usuário `aivacol` (idempotente) |
| `npm run seed:vehicles` | Insere veículos do `seed_vehicles.json` (idempotente) |
| `npm run test` | Testes unitários |
| `npm run test:e2e` | Testes E2E (requer infra rodando) |
| `npm run test:cov` | Cobertura de testes |
| `npm run smoke` | Bateria de validação HTTP contra a app no ar |

---

## Endpoints

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `GET` | `/health` | Público | Status da aplicação |
| `POST` | `/auth/login` | Público | Login → retorna JWT |
| `GET/POST/PATCH/DELETE` | `/models` | JWT | CRUD de modelos |
| `GET/POST/PATCH/DELETE` | `/vehicles` | JWT | CRUD de veículos (cache Redis) |
| `GET` | `/vehicles?page=1&limit=20` | JWT | Listagem paginada |
| `GET/POST/PATCH/DELETE` | `/brands` | JWT | CRUD de marcas (bônus) |
| `POST` | `/brands/:id/models/:modelId` | JWT | Associar model a brand |
| `DELETE` | `/brands/:id/models/:modelId` | JWT | Desassociar model de brand |

---

## Decisões Arquiteturais (ADRs)

### ADR-01 — JWT Guard Global
Guard JWT aplicado via `APP_GUARD` — padrão **fechado por default**. Nenhuma rota
fica exposta por esquecimento. Rotas públicas usam `@Public()` explicitamente
(`/auth/login`, `/health`).
**Descartado:** guard manual por rota (frágil, esquece-se de proteger).

### ADR-02 — `created_by` como FK para `users`
Preenchido automaticamente a partir do `sub` do JWT via `@CurrentUser()`.
Garante rastreabilidade relacional correta; o seed `aivacol` é a origem dos
registros criados manualmente.
**Descartado:** string solta — perde integridade referencial.

### ADR-03 — Cache Redis com invalidação explícita
Chaves `vehicle:<id>` (item) e `vehicles:list:<page>:<limit>` (listagem).
TTL configurável via `REDIS_TTL`. Invalidação explícita por chave em toda
mutação (create/update/delete).
**Sem `SCAN/KEYS`:** custoso em produção com muitas chaves.
**Evolução documentada:** namespace versionado (`vehicles:v2:list:*`) para
invalidação em massa atômica sem SCAN.

### ADR-04 — SQL Server com migrations (sem `synchronize`)
`synchronize: false` desde o início. Schema 100% via migrations TypeORM
geradas/versionadas. `trustServerCertificate` habilitado apenas fora de
produção (`NODE_ENV !== 'production'`); em produção o certificado deve ser válido.
Critério explícito de avaliação e a forma correta de versionar schema.

### ADR-05 — Auditoria event-driven no MongoDB
`AuditInterceptor` global captura cada interação e o `AuditService` persiste no
MongoDB de forma **idempotente** (`$setOnInsert` por `eventId`), em
**fire-and-forget** — a auditoria nunca bloqueia nem afeta a resposta.
**Resiliência:** Mongo indisponível → CRUD continua sem degradação.
**Simplificação consciente:** uma abordagem inicial usava **RabbitMQ** com um
consumer separado para a auditoria. Para este escopo, o broker era complexidade
desproporcional a um log — a gravação direta entrega a mesma garantia
(idempotência + resiliência) com metade das peças.

### ADR-06 — `BaseEntity` para metadados
Classe abstrata com `id` (UUID), `created_at`, `updated_at`, `created_by`
herdada por todas as entidades de domínio. Elimina repetição e padroniza
a modelagem sem código duplicado.

---

## Variáveis de ambiente

| Variável | Obrigatória | Default | Descrição |
|---|---|---|---|
| `DB_HOST` | Sim | — | Host do SQL Server |
| `DB_PORT` | Não | `1433` | Porta |
| `DB_USERNAME` | Sim | — | Usuário |
| `DB_PASSWORD` | Sim | — | Senha |
| `DB_DATABASE` | Sim | — | Nome do banco |
| `JWT_SECRET` | Sim | — | Segredo do JWT |
| `JWT_EXPIRES_IN` | Não | `1d` | Expiração do token |
| `REDIS_HOST` | Não | `localhost` | Host do Redis |
| `REDIS_PORT` | Não | `6379` | Porta |
| `REDIS_TTL` | Não | `3600` | TTL do cache (segundos) |
| `MONGO_URI` | Não | — | URI do MongoDB (auditoria) |

> O app não inicia se as variáveis obrigatórias (`DB_*`, `JWT_SECRET`) estiverem ausentes.
> A auditoria é um bônus resiliente: sem `MONGO_URI` (ou com o Mongo fora), o núcleo continua funcionando (ADR-05).

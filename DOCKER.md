# Docker — Local e Produção

Este projeto entrega o bônus **Dockerfile multistage + Docker Compose completo**
com uma decisão deliberada: **a imagem é otimizada para rodar localmente em um
comando**, e o caminho para produção está documentado abaixo (não construído).

> **Por que essa separação?** O teste valida o *backend* rodando localmente.
> Endurecer uma imagem de produção (camada minimal, segredos, TLS, migrations
> como job) traria fricção que nada diz sobre a qualidade do código. Entregamos
> o local funcional e mapeamos produção como decisão consciente, não como dívida.

---

## Subir local — um comando

```bash
cp .env.example .env      # ajuste DB_PASSWORD / JWT_SECRET se quiser
docker compose up --build
```

Isso sobe **SQL Server + Redis + MongoDB + a API**, e a própria API faz o
**bootstrap idempotente** no start (ver `docker-entrypoint.sh`):

1. `create-database` — cria o banco `aivacol` se não existir;
2. `migrate` — aplica as migrations pendentes;
3. `seed` — cria o usuário `aivacol` (`Aivacol@2024`);
4. inicia a API em `http://localhost:3000`.

Como cada passo é idempotente, reiniciar o container é seguro. Verifique:

```bash
curl http://localhost:3000/health        # → {"status":"ok","database":"connected"}
npm run smoke                            # bateria HTTP: login, CRUDs, cache, regras
```

Para zerar tudo (inclusive dados): `docker compose down -v`.

---

## Como a imagem é construída (multistage)

```
builder (node:20-slim)              runtime (node:20-slim)
  npm install (todas as deps)  ──▶    copia node_modules + dist do builder
  npm run build  (dist/)              ENTRYPOINT: bootstrap + node dist/main
```

- **`node:20-slim`** (glibc) compila o módulo nativo `bcrypt` de forma confiável,
  sem o toolchain extra que o Alpine/musl exigiria.
- O builder usa **`npm install`** (não `npm ci`): o build local fica robusto a um
  lock gerado em outro SO (ex.: Windows omite deps opcionais de linux). O runtime
  **copia o `node_modules` do builder** em vez de reinstalar — sem segundo install
  e sem fricção de lockfile cross-platform.
- **`NODE_ENV=development`** no runtime mantém `trustServerCertificate=true`,
  necessário para conectar ao SQL Server local (certificado self-signed).

---

## Modo alternativo — infra no Docker, app no host

Útil no desenvolvimento (hot-reload, iteração rápida):

```bash
docker compose up -d sqlserver redis mongo
npm run db:setup        # db:create + migration:run + seed
npm run start:dev
```

O `.env` usa `localhost`; no `docker compose up` completo, o compose sobrescreve
os hosts pelos nomes de serviço (`DB_HOST=sqlserver`, etc.).

---

## Caminho para produção (o que mudaria)

A imagem atual é deliberadamente *local-friendly*. Para um deploy real:

| Aspecto | Local (hoje) | Produção |
|---|---|---|
| Instalação de deps | `npm install` (robusto a lock/SO) + `node_modules` completo | `npm ci --omit=dev` (lock limpo, reprodutível, minimal) |
| `NODE_ENV` | `development` | `production` (com **TLS válido** no SQL, sem `trustServerCertificate`) |
| Migrations | no entrypoint a cada start | **job/step separado** no pipeline (evita corrida entre réplicas) |
| Seed | no entrypoint | **nunca** em produção |
| Segredos | `.env` | gerenciador de segredos (Vault, SSM, etc.) — nada de `.env` na imagem |
| Banco | container efêmero | instância gerenciada, backups, alta disponibilidade |
| Observabilidade | logs no stdout | logs estruturados agregados + métricas/health probes |

Nenhuma dessas mudanças exige reescrever a aplicação — são ajustes de
empacotamento e operação. A separação `builder`/`runtime` já existe; produção
apenas trocaria a estratégia de instalação e as variáveis de ambiente.

# --- Builder ---
# node:20-slim (glibc) constrói o módulo nativo bcrypt de forma confiável.
FROM node:20-slim AS builder

WORKDIR /app

COPY package*.json ./
# npm install (não `npm ci`) torna o build local robusto a um lock gerado em
# outro SO (ex.: Windows omite deps opcionais de linux). Em produção, com lock
# limpo, prefira `npm ci` para builds reprodutíveis — ver DOCKER.md.
RUN npm install

COPY . .
RUN npm run build

# --- Runtime (local/dev-friendly) ---
FROM node:20-slim AS runtime

WORKDIR /app

# NODE_ENV=development mantém trustServerCertificate=true para conectar ao
# SQL Server local (certificado self-signed). O que muda em produção está
# documentado em DOCKER.md (imagem minimal com --omit=dev, NODE_ENV=production
# com TLS válido, migrations como job separado, sem seed).
ENV NODE_ENV=development

# Copia node_modules já resolvido (com bcrypt compilado para linux no builder),
# evitando um segundo install no runtime e a fricção de lock cross-platform.
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package.json ./package.json
COPY docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh

EXPOSE 3000

# Bootstrap idempotente (db:create + migrations + seed) e então inicia a API.
ENTRYPOINT ["./docker-entrypoint.sh"]

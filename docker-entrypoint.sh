#!/bin/sh
# Bootstrap idempotente da API: prepara o banco e então inicia o servidor.
# Como cada passo é idempotente, é seguro rodar a cada start do container.
set -e

echo "🔧 [1/3] Criando banco de dados (se necessário)..."
node dist/database/create-database.js

echo "🔧 [2/3] Aplicando migrations..."
node dist/database/migrate.js

echo "🔧 [3/3] Seed do usuário aivacol..."
node dist/database/seeds/seed.js

echo "🚀 Iniciando API..."
exec node dist/main

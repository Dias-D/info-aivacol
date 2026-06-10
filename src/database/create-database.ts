import 'dotenv/config';
import { DataSource } from 'typeorm';

/**
 * Cria o banco de dados alvo se ele ainda não existir.
 *
 * O TypeORM gerencia o *schema* (via migrations), mas não cria o *database* em
 * si. Este script conecta no banco `master` do SQL Server e executa um
 * CREATE DATABASE idempotente — deve rodar antes de `migration:run`.
 */
async function createDatabase(): Promise<void> {
  const dbName = process.env.DB_DATABASE;
  if (!dbName) throw new Error('DB_DATABASE não definido no ambiente');

  const master = new DataSource({
    type: 'mssql',
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT ?? '1433', 10),
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: 'master',
    synchronize: false,
    extra: {
      trustServerCertificate: process.env.NODE_ENV !== 'production',
    },
  });

  await master.initialize();
  await master.query(
    `IF DB_ID('${dbName}') IS NULL CREATE DATABASE [${dbName}]`,
  );
  console.log(`Banco "${dbName}" pronto.`);
  await master.destroy();
}

createDatabase().catch((err) => {
  console.error('Erro ao criar o banco:', err);
  process.exit(1);
});

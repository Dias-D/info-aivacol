import { AppDataSource } from './data-source';

/**
 * Roda as migrations pendentes de forma programática (sem o CLI ts-node), para
 * poder executar na imagem de produção a partir do JS compilado. Idempotente:
 * o TypeORM aplica apenas o que ainda não foi executado.
 */
async function migrate(): Promise<void> {
  await AppDataSource.initialize();
  const executed = await AppDataSource.runMigrations();
  console.log(
    executed.length > 0
      ? `Migrations aplicadas: ${executed.map((m) => m.name).join(', ')}`
      : 'Nenhuma migration pendente.',
  );
  await AppDataSource.destroy();
}

migrate().catch((err) => {
  console.error('Erro ao rodar migrations:', err);
  process.exit(1);
});

import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { AppDataSource } from '../data-source';

async function seed() {
  await AppDataSource.initialize();

  const userRepo = AppDataSource.getRepository('users');

  const existing = await userRepo.findOneBy({ nickname: 'aivacol' });
  if (existing) {
    console.log('Seed: usuário aivacol já existe, nenhuma ação necessária.');
    await AppDataSource.destroy();
    return;
  }

  const password = await bcrypt.hash('Aivacol@2024', 10);
  await userRepo.save({
    nickname: 'aivacol',
    name: 'Aivacol Admin',
    email: 'admin@aivacol.com',
    password,
  });

  console.log('Seed: usuário aivacol criado com sucesso.');
  await AppDataSource.destroy();
}

seed().catch((err) => {
  console.error('Erro no seed:', err);
  process.exit(1);
});

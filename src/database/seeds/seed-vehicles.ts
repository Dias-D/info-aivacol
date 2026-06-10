import 'dotenv/config';
import { AppDataSource } from '../data-source';
import vehiclesData from './seed_vehicles.json';

async function seedVehicles() {
  await AppDataSource.initialize();

  const vehicleRepo = AppDataSource.getRepository('vehicles');
  const modelRepo = AppDataSource.getRepository('models');

  // Busca ou cria um model de referência para o seed
  let model = (await modelRepo.findOneBy({ name: 'Seed Model' })) as {
    id: string;
  } | null;
  if (!model) {
    model = (await modelRepo.save({
      name: 'Seed Model',
      brandId: null,
      createdBy: null,
    })) as unknown as { id: string };
    console.log('Seed: model de referência criado.');
  }

  let created = 0;
  let skipped = 0;

  for (const data of vehiclesData) {
    const existing = await vehicleRepo.findOneBy({
      licensePlate: data.license_plate,
    });
    if (existing) {
      skipped++;
      continue;
    }
    await vehicleRepo.save({
      licensePlate: data.license_plate,
      chassis: data.chassis,
      renavam: data.renavam,
      year: data.year,
      modelId: model.id,
      createdBy: null,
    });
    created++;
  }

  console.log(
    `Seed vehicles: ${created} criados, ${skipped} ignorados (já existiam).`,
  );
  await AppDataSource.destroy();
}

seedVehicles().catch((err) => {
  console.error('Erro no seed de vehicles:', err);
  process.exit(1);
});

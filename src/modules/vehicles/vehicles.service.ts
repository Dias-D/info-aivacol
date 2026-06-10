import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CacheService } from '../cache/cache.service';
import { ModelsService } from '../models/models.service';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { Vehicle } from './vehicle.entity';

@Injectable()
export class VehiclesService {
  private readonly CACHE_PREFIX = 'vehicle';
  private readonly LIST_KEY = 'vehicles:list';

  constructor(
    @InjectRepository(Vehicle)
    private readonly vehiclesRepository: Repository<Vehicle>,
    private readonly modelsService: ModelsService,
    private readonly cacheService: CacheService,
  ) {}

  async create(dto: CreateVehicleDto, user: JwtPayload): Promise<Vehicle> {
    await this.modelsService.findOne(dto.model_id);
    await this.assertUnique(dto.license_plate, dto.chassis);

    const vehicle = this.vehiclesRepository.create({
      licensePlate: dto.license_plate,
      chassis: dto.chassis,
      renavam: dto.renavam,
      year: dto.year,
      modelId: dto.model_id,
      createdBy: user.sub,
    });
    const saved = await this.vehiclesRepository.save(vehicle);
    await this.invalidateList();
    return saved;
  }

  async findAll(
    pagination: PaginationDto,
  ): Promise<{ data: Vehicle[]; total: number; page: number; limit: number }> {
    const { page = 1, limit = 20 } = pagination;
    const cacheKey = `${this.LIST_KEY}:${page}:${limit}`;

    const cached = await this.cacheService.get<{
      data: Vehicle[];
      total: number;
      page: number;
      limit: number;
    }>(cacheKey);
    if (cached) return cached;

    const [data, total] = await this.vehiclesRepository.findAndCount({
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    const result = { data, total, page, limit };
    await this.cacheService.set(cacheKey, result);
    return result;
  }

  async findOne(id: string): Promise<Vehicle> {
    const cacheKey = `${this.CACHE_PREFIX}:${id}`;

    const cached = await this.cacheService.get<Vehicle>(cacheKey);
    if (cached) return cached;

    const vehicle = await this.vehiclesRepository.findOneBy({ id });
    if (!vehicle) throw new NotFoundException(`Vehicle ${id} não encontrado`);

    await this.cacheService.set(cacheKey, vehicle);
    return vehicle;
  }

  async update(
    id: string,
    dto: UpdateVehicleDto,
    _user: JwtPayload,
  ): Promise<Vehicle> {
    const vehicle = await this.findOne(id);

    if (dto.license_plate && dto.license_plate !== vehicle.licensePlate) {
      await this.assertUnique(dto.license_plate, null, id);
    }
    if (dto.chassis && dto.chassis !== vehicle.chassis) {
      await this.assertUnique(null, dto.chassis, id);
    }
    if (dto.model_id && dto.model_id !== vehicle.modelId) {
      await this.modelsService.findOne(dto.model_id);
    }

    Object.assign(vehicle, {
      ...(dto.license_plate && { licensePlate: dto.license_plate }),
      ...(dto.chassis && { chassis: dto.chassis }),
      ...(dto.renavam && { renavam: dto.renavam }),
      ...(dto.year && { year: dto.year }),
      ...(dto.model_id && { modelId: dto.model_id }),
    });

    const saved = await this.vehiclesRepository.save(vehicle);
    await this.invalidateItem(id);
    await this.invalidateList();
    return saved;
  }

  async remove(id: string): Promise<void> {
    const vehicle = await this.findOne(id);
    await this.vehiclesRepository.remove(vehicle);
    await this.invalidateItem(id);
    await this.invalidateList();
  }

  private async assertUnique(
    licensePlate: string | null,
    chassis: string | null,
    excludeId?: string,
  ): Promise<void> {
    if (licensePlate) {
      const qb = this.vehiclesRepository
        .createQueryBuilder('v')
        .where('v.license_plate = :lp', { lp: licensePlate });
      if (excludeId) qb.andWhere('v.id != :id', { id: excludeId });
      if (await qb.getOne())
        throw new ConflictException(`Placa ${licensePlate} já cadastrada`);
    }
    if (chassis) {
      const qb = this.vehiclesRepository
        .createQueryBuilder('v')
        .where('v.chassis = :ch', { ch: chassis });
      if (excludeId) qb.andWhere('v.id != :id', { id: excludeId });
      if (await qb.getOne())
        throw new ConflictException(`Chassi ${chassis} já cadastrado`);
    }
  }

  private invalidateItem(id: string): Promise<void> {
    return this.cacheService.del(`${this.CACHE_PREFIX}:${id}`);
  }

  private async invalidateList(): Promise<void> {
    // Invalidação explícita das páginas mais comuns (p1/p2 com limit 20 e 50).
    // Tradeoff documentado no ADR-03: sem SCAN/KEYS em produção.
    // Evolução: namespace versionado (vehicles:v2:list:*) para flush atômico.
    const keys = [
      `${this.LIST_KEY}:1:20`,
      `${this.LIST_KEY}:1:50`,
      `${this.LIST_KEY}:2:20`,
    ];
    await this.cacheService.del(...keys);
  }
}

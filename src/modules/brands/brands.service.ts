import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { JwtPayload } from '../../common/decorators/current-user.decorator';
import { Model } from '../models/model.entity';
import { Brand } from './brand.entity';
import { CreateBrandDto } from './dto/create-brand.dto';
import { UpdateBrandDto } from './dto/update-brand.dto';

@Injectable()
export class BrandsService {
  constructor(
    @InjectRepository(Brand)
    private readonly brandsRepository: Repository<Brand>,
    @InjectRepository(Model)
    private readonly modelsRepository: Repository<Model>,
  ) {}

  async create(dto: CreateBrandDto, user: JwtPayload): Promise<Brand> {
    const existing = await this.brandsRepository.findOneBy({ name: dto.name });
    if (existing) throw new ConflictException(`Marca "${dto.name}" já existe`);

    const brand = this.brandsRepository.create({ ...dto, createdBy: user.sub });
    return this.brandsRepository.save(brand);
  }

  findAll(): Promise<Brand[]> {
    return this.brandsRepository.find({ order: { name: 'ASC' } });
  }

  async findOne(id: string): Promise<Brand> {
    const brand = await this.brandsRepository.findOne({
      where: { id },
      relations: { models: true },
    });
    if (!brand) throw new NotFoundException(`Brand ${id} não encontrada`);
    return brand;
  }

  async update(
    id: string,
    dto: UpdateBrandDto,
    _user: JwtPayload,
  ): Promise<Brand> {
    const brand = await this.findOne(id);
    if (dto.name && dto.name !== brand.name) {
      const existing = await this.brandsRepository.findOneBy({
        name: dto.name,
      });
      if (existing)
        throw new ConflictException(`Marca "${dto.name}" já existe`);
    }
    Object.assign(brand, dto);
    return this.brandsRepository.save(brand);
  }

  async remove(id: string): Promise<void> {
    const brand = await this.findOne(id);
    await this.brandsRepository.remove(brand);
  }

  async associateModel(brandId: string, modelId: string): Promise<Model> {
    const brand = await this.findOne(brandId);
    const model = await this.modelsRepository.findOneBy({ id: modelId });
    if (!model) throw new NotFoundException(`Model ${modelId} não encontrado`);

    model.brandId = brand.id;
    return this.modelsRepository.save(model);
  }

  async dissociateModel(modelId: string): Promise<Model> {
    const model = await this.modelsRepository.findOneBy({ id: modelId });
    if (!model) throw new NotFoundException(`Model ${modelId} não encontrado`);

    model.brandId = null;
    return this.modelsRepository.save(model);
  }
}

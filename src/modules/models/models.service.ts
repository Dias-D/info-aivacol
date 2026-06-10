import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtPayload } from '../../common/decorators/current-user.decorator';
import { CreateModelDto } from './dto/create-model.dto';
import { UpdateModelDto } from './dto/update-model.dto';
import { Model } from './model.entity';

@Injectable()
export class ModelsService {
  constructor(
    @InjectRepository(Model)
    private readonly modelsRepository: Repository<Model>,
  ) {}

  create(dto: CreateModelDto, user: JwtPayload): Promise<Model> {
    const model = this.modelsRepository.create({ ...dto, createdBy: user.sub });
    return this.modelsRepository.save(model);
  }

  findAll(): Promise<Model[]> {
    // Expande a relação `brand` — a resposta traz o objeto da marca quando
    // existe (mais rica que só a FK `brandId`), sem 2ª chamada do cliente.
    return this.modelsRepository.find({
      relations: { brand: true },
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<Model> {
    const model = await this.modelsRepository.findOne({
      where: { id },
      relations: { brand: true },
    });
    if (!model) throw new NotFoundException(`Model ${id} não encontrado`);
    return model;
  }

  async update(
    id: string,
    dto: UpdateModelDto,
    user: JwtPayload,
  ): Promise<Model> {
    const model = await this.findOne(id);
    Object.assign(model, dto, { createdBy: model.createdBy ?? user.sub });
    return this.modelsRepository.save(model);
  }

  async remove(id: string): Promise<void> {
    const model = await this.findOne(id);
    await this.modelsRepository.remove(model);
  }
}

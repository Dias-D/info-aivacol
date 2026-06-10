import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Model } from './model.entity';
import { ModelsService } from './models.service';

const mockUser = { sub: 'user-uuid', nickname: 'aivacol' };

const mockModel: Model = {
  id: 'model-uuid',
  name: 'Civic',
  brandId: null,
  brand: null,
  createdBy: 'user-uuid',
  createdAt: new Date(),
  updatedAt: new Date(),
};

type MockRepo = Partial<Record<keyof Repository<Model>, jest.Mock>>;

const createMockRepo = (): MockRepo => ({
  create: jest.fn(),
  save: jest.fn(),
  find: jest.fn(),
  findOne: jest.fn(),
  remove: jest.fn(),
});

describe('ModelsService', () => {
  let service: ModelsService;
  let repo: MockRepo;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ModelsService,
        { provide: getRepositoryToken(Model), useValue: createMockRepo() },
      ],
    }).compile();

    service = module.get(ModelsService);
    repo = module.get(getRepositoryToken(Model));
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    it('cria model com created_by do usuário autenticado', async () => {
      repo.create!.mockReturnValue(mockModel);
      repo.save!.mockResolvedValue(mockModel);

      const result = await service.create({ name: 'Civic' }, mockUser);

      expect(repo.create).toHaveBeenCalledWith({
        name: 'Civic',
        createdBy: mockUser.sub,
      });
      expect(result).toEqual(mockModel);
    });
  });

  describe('findAll', () => {
    it('retorna lista de models expandindo a relação brand', async () => {
      repo.find!.mockResolvedValue([mockModel]);

      const result = await service.findAll();

      expect(result).toHaveLength(1);
      expect(repo.find).toHaveBeenCalledWith({
        relations: { brand: true },
        order: { createdAt: 'DESC' },
      });
    });
  });

  describe('findOne', () => {
    it('retorna model existente', async () => {
      repo.findOne!.mockResolvedValue(mockModel);

      const result = await service.findOne('model-uuid');

      expect(result).toEqual(mockModel);
    });

    it('carrega o objeto da marca (relação brand) junto do model', async () => {
      const brand = { id: 'brand-uuid', name: 'Toyota' };
      const modelComBrand = { ...mockModel, brandId: 'brand-uuid', brand };
      repo.findOne!.mockResolvedValue(modelComBrand);

      const result = await service.findOne('model-uuid');

      expect(repo.findOne).toHaveBeenCalledWith({
        where: { id: 'model-uuid' },
        relations: { brand: true },
      });
      expect(result.brand).toEqual(brand);
    });

    it('lança NotFoundException para id inexistente', async () => {
      repo.findOne!.mockResolvedValue(null);

      await expect(service.findOne('inexistente')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('atualiza model existente', async () => {
      const updated = { ...mockModel, name: 'Corolla' };
      repo.findOne!.mockResolvedValue(mockModel);
      repo.save!.mockResolvedValue(updated);

      const result = await service.update(
        'model-uuid',
        { name: 'Corolla' },
        mockUser,
      );

      expect(result.name).toBe('Corolla');
    });

    it('lança NotFoundException ao atualizar id inexistente', async () => {
      repo.findOne!.mockResolvedValue(null);

      await expect(
        service.update('inexistente', { name: 'X' }, mockUser),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('remove model existente', async () => {
      repo.findOne!.mockResolvedValue(mockModel);
      repo.remove!.mockResolvedValue(mockModel);

      await expect(service.remove('model-uuid')).resolves.toBeUndefined();
      expect(repo.remove).toHaveBeenCalledWith(mockModel);
    });

    it('lança NotFoundException ao remover id inexistente', async () => {
      repo.findOne!.mockResolvedValue(null);

      await expect(service.remove('inexistente')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});

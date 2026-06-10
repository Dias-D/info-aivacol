import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Model } from '../models/model.entity';
import { Brand } from './brand.entity';
import { BrandsService } from './brands.service';

const mockUser = { sub: 'user-uuid', nickname: 'aivacol' };

const mockBrand: Brand = {
  id: 'brand-uuid',
  name: 'Toyota',
  models: [],
  createdBy: 'user-uuid',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockModel: Model = {
  id: 'model-uuid',
  name: 'Civic',
  brandId: null,
  brand: null,
  createdBy: 'user-uuid',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const createMockBrandRepo = () => ({
  create: jest.fn(),
  save: jest.fn(),
  find: jest.fn(),
  findOne: jest.fn(),
  findOneBy: jest.fn(),
  remove: jest.fn(),
});

const createMockModelRepo = () => ({
  findOneBy: jest.fn(),
  save: jest.fn(),
});

describe('BrandsService', () => {
  let service: BrandsService;
  let brandRepo: ReturnType<typeof createMockBrandRepo>;
  let modelRepo: ReturnType<typeof createMockModelRepo>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BrandsService,
        { provide: getRepositoryToken(Brand), useValue: createMockBrandRepo() },
        { provide: getRepositoryToken(Model), useValue: createMockModelRepo() },
      ],
    }).compile();

    service = module.get(BrandsService);
    brandRepo = module.get(getRepositoryToken(Brand));
    modelRepo = module.get(getRepositoryToken(Model));
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    it('cria brand com nome único', async () => {
      brandRepo.findOneBy.mockResolvedValue(null);
      brandRepo.create.mockReturnValue(mockBrand);
      brandRepo.save.mockResolvedValue(mockBrand);

      const result = await service.create({ name: 'Toyota' }, mockUser);

      expect(result.name).toBe('Toyota');
    });

    it('lança ConflictException para nome duplicado', async () => {
      brandRepo.findOneBy.mockResolvedValue(mockBrand);

      await expect(
        service.create({ name: 'Toyota' }, mockUser),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findOne', () => {
    it('retorna brand com models relacionados', async () => {
      brandRepo.findOne.mockResolvedValue(mockBrand);

      const result = await service.findOne('brand-uuid');

      expect(brandRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'brand-uuid' },
        relations: { models: true },
      });
      expect(result).toEqual(mockBrand);
    });

    it('lança NotFoundException para id inexistente', async () => {
      brandRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('inexistente')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findAll', () => {
    it('retorna todas as marcas ordenadas por nome', async () => {
      brandRepo.find.mockResolvedValue([mockBrand]);

      const result = await service.findAll();

      expect(brandRepo.find).toHaveBeenCalledWith({ order: { name: 'ASC' } });
      expect(result).toEqual([mockBrand]);
    });

    it('retorna array vazio quando nao ha marcas', async () => {
      brandRepo.find.mockResolvedValue([]);

      const result = await service.findAll();

      expect(result).toHaveLength(0);
    });
  });

  describe('update', () => {
    it('atualiza nome da brand sem conflito', async () => {
      // Usa cópia para que Object.assign() dentro do service não mute mockBrand
      const brandSnapshot = { ...mockBrand };
      const updatedBrand = { ...mockBrand, name: 'Honda' };
      brandRepo.findOne.mockResolvedValue(brandSnapshot);
      brandRepo.findOneBy.mockResolvedValue(null); // sem conflito
      brandRepo.save.mockResolvedValue(updatedBrand);

      const result = await service.update(
        'brand-uuid',
        { name: 'Honda' },
        mockUser,
      );

      expect(brandRepo.save).toHaveBeenCalled();
      expect(result.name).toBe('Honda');
    });

    it('lanca ConflictException quando novo nome ja existe em outra brand', async () => {
      // Usa cópia para evitar que mutações de testes anteriores afetem brand.name
      const brandSnapshot = { ...mockBrand }; // name: 'Toyota'
      const outraBrand = { ...mockBrand, id: 'outro-uuid', name: 'Honda' };
      brandRepo.findOne.mockResolvedValue(brandSnapshot);
      brandRepo.findOneBy.mockResolvedValue(outraBrand); // nome já existe

      await expect(
        service.update('brand-uuid', { name: 'Honda' }, mockUser),
      ).rejects.toThrow(ConflictException);
    });

    it('nao checa conflito quando nome nao muda', async () => {
      // Usa cópia para garantir que name continua 'Toyota' independente de outros testes
      const brandSnapshot = { ...mockBrand }; // name: 'Toyota'
      brandRepo.findOne.mockResolvedValue(brandSnapshot);
      brandRepo.save.mockResolvedValue(brandSnapshot);

      await service.update('brand-uuid', { name: 'Toyota' }, mockUser);

      // findOneBy para conflito de nome NÃO deve ser chamado quando nome é igual
      expect(brandRepo.findOneBy).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('remove brand existente', async () => {
      brandRepo.findOne.mockResolvedValue(mockBrand);
      brandRepo.remove.mockResolvedValue(undefined);

      await expect(service.remove('brand-uuid')).resolves.toBeUndefined();

      expect(brandRepo.remove).toHaveBeenCalledWith(mockBrand);
    });

    it('lanca NotFoundException para id inexistente', async () => {
      brandRepo.findOne.mockResolvedValue(null);

      await expect(service.remove('inexistente')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('associateModel', () => {
    it('associa model à brand', async () => {
      brandRepo.findOne.mockResolvedValue(mockBrand);
      modelRepo.findOneBy.mockResolvedValue(mockModel);
      modelRepo.save.mockResolvedValue({ ...mockModel, brandId: 'brand-uuid' });

      const result = await service.associateModel('brand-uuid', 'model-uuid');

      expect(result.brandId).toBe('brand-uuid');
    });

    it('lança NotFoundException se model não existe', async () => {
      brandRepo.findOne.mockResolvedValue(mockBrand);
      modelRepo.findOneBy.mockResolvedValue(null);

      await expect(
        service.associateModel('brand-uuid', 'inexistente'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('dissociateModel', () => {
    it('remove associação do model', async () => {
      const modelWithBrand = { ...mockModel, brandId: 'brand-uuid' };
      modelRepo.findOneBy.mockResolvedValue(modelWithBrand);
      modelRepo.save.mockResolvedValue({ ...modelWithBrand, brandId: null });

      const result = await service.dissociateModel('model-uuid');

      expect(result.brandId).toBeNull();
    });
  });
});

import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CacheService } from '../cache/cache.service';
import { Model } from '../models/model.entity';
import { ModelsService } from '../models/models.service';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { Vehicle } from './vehicle.entity';
import { VehiclesService } from './vehicles.service';

const mockUser = { sub: 'user-uuid', nickname: 'aivacol' };

const mockVehicle: Vehicle = {
  id: 'vehicle-uuid',
  licensePlate: 'ABC1D23',
  chassis: 'CHASSIS001',
  renavam: '12345678901',
  year: 2022,
  modelId: 'model-uuid',
  model: undefined as unknown as Model,
  createdBy: 'user-uuid',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const createMockRepo = () => ({
  create: jest.fn(),
  save: jest.fn(),
  findOneBy: jest.fn(),
  findAndCount: jest.fn(),
  remove: jest.fn(),
  createQueryBuilder: jest.fn().mockReturnValue({
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getOne: jest.fn().mockResolvedValue(null),
  }),
});

const createMockCache = () => ({
  get: jest.fn().mockResolvedValue(null),
  set: jest.fn().mockResolvedValue(undefined),
  del: jest.fn().mockResolvedValue(undefined),
});

const createMockModelsService = () => ({
  findOne: jest.fn().mockResolvedValue({ id: 'model-uuid', name: 'Civic' }),
});

describe('VehiclesService', () => {
  let service: VehiclesService;
  let repo: ReturnType<typeof createMockRepo>;
  let cache: ReturnType<typeof createMockCache>;
  let modelsService: ReturnType<typeof createMockModelsService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VehiclesService,
        { provide: getRepositoryToken(Vehicle), useValue: createMockRepo() },
        { provide: CacheService, useValue: createMockCache() },
        { provide: ModelsService, useValue: createMockModelsService() },
      ],
    }).compile();

    service = module.get(VehiclesService);
    repo = module.get(getRepositoryToken(Vehicle));
    cache = module.get(CacheService);
    modelsService = module.get(ModelsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    const dto: CreateVehicleDto = {
      license_plate: 'ABC1D23',
      chassis: 'CHASSIS001',
      renavam: '12345678901',
      year: 2022,
      model_id: 'model-uuid',
    };

    it('cria veículo e invalida cache de listagem', async () => {
      repo.create.mockReturnValue(mockVehicle);
      repo.save.mockResolvedValue(mockVehicle);

      const result = await service.create(dto, mockUser);

      expect(modelsService.findOne).toHaveBeenCalledWith(dto.model_id);
      expect(repo.save).toHaveBeenCalled();
      expect(cache.del).toHaveBeenCalled();
      expect(result).toEqual(mockVehicle);
    });

    it('lança NotFoundException se model_id não existe', async () => {
      modelsService.findOne.mockRejectedValue(new NotFoundException());

      await expect(service.create(dto, mockUser)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('lança ConflictException se placa já cadastrada', async () => {
      repo.createQueryBuilder.mockReturnValue({
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(mockVehicle),
      });

      await expect(service.create(dto, mockUser)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('findOne', () => {
    it('retorna do cache quando disponível', async () => {
      cache.get.mockResolvedValue(mockVehicle);

      const result = await service.findOne('vehicle-uuid');

      expect(cache.get).toHaveBeenCalledWith('vehicle:vehicle-uuid');
      expect(repo.findOneBy).not.toHaveBeenCalled();
      expect(result).toEqual(mockVehicle);
    });

    it('busca no banco e armazena no cache quando miss', async () => {
      cache.get.mockResolvedValue(null);
      repo.findOneBy.mockResolvedValue(mockVehicle);

      const result = await service.findOne('vehicle-uuid');

      expect(repo.findOneBy).toHaveBeenCalledWith({ id: 'vehicle-uuid' });
      expect(cache.set).toHaveBeenCalledWith(
        'vehicle:vehicle-uuid',
        mockVehicle,
      );
      expect(result).toEqual(mockVehicle);
    });

    it('lança NotFoundException para id inexistente', async () => {
      cache.get.mockResolvedValue(null);
      repo.findOneBy.mockResolvedValue(null);

      await expect(service.findOne('inexistente')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findAll', () => {
    it('retorna listagem paginada e armazena no cache', async () => {
      repo.findAndCount.mockResolvedValue([[mockVehicle], 1]);

      const result = await service.findAll({ page: 1, limit: 20 });

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(cache.set).toHaveBeenCalledWith('vehicles:list:1:20', result);
    });

    it('retorna do cache na segunda leitura', async () => {
      const cachedResult = {
        data: [mockVehicle],
        total: 1,
        page: 1,
        limit: 20,
      };
      cache.get.mockResolvedValue(cachedResult);

      const result = await service.findAll({ page: 1, limit: 20 });

      expect(repo.findAndCount).not.toHaveBeenCalled();
      expect(result).toEqual(cachedResult);
    });
  });

  describe('update', () => {
    // Importante: cada teste usa { ...mockVehicle } porque update() faz
    // Object.assign(vehicle, ...) e mutaria o mock compartilhado entre testes.
    it('atualiza veículo e invalida cache do item e lista', async () => {
      cache.get.mockResolvedValue({ ...mockVehicle });
      repo.save.mockResolvedValue({ ...mockVehicle, renavam: '99999999999' });

      const result = await service.update(
        'vehicle-uuid',
        { renavam: '99999999999' },
        mockUser,
      );

      expect(repo.save).toHaveBeenCalled();
      expect(cache.del).toHaveBeenCalledWith('vehicle:vehicle-uuid');
      expect(result.renavam).toBe('99999999999');
    });

    it('revalida unicidade da placa ao alterar license_plate (sem conflito)', async () => {
      cache.get.mockResolvedValue({ ...mockVehicle });
      const getOne = jest.fn().mockResolvedValue(null); // nenhuma outra placa igual
      repo.createQueryBuilder.mockReturnValue({
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne,
      });
      repo.save.mockResolvedValue({ ...mockVehicle, licensePlate: 'XYZ9Z99' });

      const result = await service.update(
        'vehicle-uuid',
        { license_plate: 'XYZ9Z99' },
        mockUser,
      );

      // a regra "placa única" foi reexecutada no update, excluindo o próprio id
      expect(repo.createQueryBuilder).toHaveBeenCalled();
      expect(getOne).toHaveBeenCalled();
      expect(result.licensePlate).toBe('XYZ9Z99');
    });

    it('lança ConflictException se a nova placa já pertence a outro veículo', async () => {
      cache.get.mockResolvedValue({ ...mockVehicle });
      repo.createQueryBuilder.mockReturnValue({
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest
          .fn()
          .mockResolvedValue({ ...mockVehicle, id: 'outro-uuid' }),
      });

      await expect(
        service.update('vehicle-uuid', { license_plate: 'XYZ9Z99' }, mockUser),
      ).rejects.toThrow(ConflictException);
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('lança ConflictException se o novo chassi já pertence a outro veículo', async () => {
      cache.get.mockResolvedValue({ ...mockVehicle });
      repo.createQueryBuilder.mockReturnValue({
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getOne: jest
          .fn()
          .mockResolvedValue({ ...mockVehicle, id: 'outro-uuid' }),
      });

      await expect(
        service.update('vehicle-uuid', { chassis: 'CHASSIS999' }, mockUser),
      ).rejects.toThrow(ConflictException);
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('revalida FK ao alterar model_id e propaga NotFoundException de model inexistente', async () => {
      cache.get.mockResolvedValue({ ...mockVehicle });
      modelsService.findOne.mockRejectedValue(new NotFoundException());

      await expect(
        service.update(
          'vehicle-uuid',
          { model_id: 'model-inexistente' },
          mockUser,
        ),
      ).rejects.toThrow(NotFoundException);

      expect(modelsService.findOne).toHaveBeenCalledWith('model-inexistente');
      expect(repo.save).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('remove veículo e invalida cache', async () => {
      cache.get.mockResolvedValue(mockVehicle);
      repo.remove.mockResolvedValue(mockVehicle);

      await expect(service.remove('vehicle-uuid')).resolves.toBeUndefined();
      expect(cache.del).toHaveBeenCalledWith('vehicle:vehicle-uuid');
    });
  });
});

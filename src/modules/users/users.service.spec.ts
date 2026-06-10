import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from './user.entity';
import { UsersService } from './users.service';

const mockUser: User = {
  id: 'user-uuid',
  nickname: 'aivacol',
  name: 'Aivacol Admin',
  email: 'admin@aivacol.com',
  password: 'hashed_password',
  createdBy: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

/** Cria um mock completo do repositório para cada teste isolado */
const createMockRepo = () => ({
  createQueryBuilder: jest.fn().mockReturnValue({
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getOne: jest.fn().mockResolvedValue(mockUser),
  }),
  findOneBy: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
});

describe('UsersService', () => {
  let service: UsersService;
  let repo: ReturnType<typeof createMockRepo>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: createMockRepo() },
      ],
    }).compile();

    service = module.get(UsersService);
    repo = module.get(getRepositoryToken(User));
  });

  afterEach(() => jest.clearAllMocks());

  describe('findByNicknameOrEmail', () => {
    it('usa createQueryBuilder com addSelect de password', async () => {
      const result = await service.findByNicknameOrEmail('aivacol');

      expect(repo.createQueryBuilder).toHaveBeenCalledWith('user');
      expect(result).toEqual(mockUser);
    });

    it('retorna null quando usuario nao existe', async () => {
      repo.createQueryBuilder.mockReturnValue({
        addSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(null),
      });

      const result = await service.findByNicknameOrEmail('nao-existe');

      expect(result).toBeNull();
    });
  });

  describe('findById', () => {
    it('chama findOneBy com o id informado', async () => {
      repo.findOneBy.mockResolvedValue(mockUser);

      const result = await service.findById('user-uuid');

      expect(result).toEqual(mockUser);
      expect(repo.findOneBy).toHaveBeenCalledWith({ id: 'user-uuid' });
    });

    it('retorna null para id inexistente', async () => {
      repo.findOneBy.mockResolvedValue(null);

      const result = await service.findById('inexistente');

      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('cria entidade e persiste no banco', async () => {
      repo.create.mockReturnValue(mockUser);
      repo.save.mockResolvedValue(mockUser);

      const result = await service.create({
        nickname: 'aivacol',
        name: 'Aivacol Admin',
        email: 'admin@aivacol.com',
        password: 'hashed_password',
      });

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({ nickname: 'aivacol' }),
      );
      expect(repo.save).toHaveBeenCalledWith(mockUser);
      expect(result).toEqual(mockUser);
    });
  });
});

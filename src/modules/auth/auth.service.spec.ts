import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
}));

const mockUser = {
  id: 'uuid-123',
  nickname: 'aivacol',
  name: 'Aivacol Admin',
  email: 'admin@aivacol.com',
  password: 'hashed_password',
};

describe('AuthService', () => {
  let service: AuthService;
  let usersService: jest.Mocked<UsersService>;
  let jwtService: jest.Mocked<JwtService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: { findByNicknameOrEmail: jest.fn() },
        },
        {
          provide: JwtService,
          useValue: { sign: jest.fn().mockReturnValue('mocked.jwt.token') },
        },
      ],
    }).compile();

    service = module.get(AuthService);
    usersService = module.get(UsersService);
    jwtService = module.get(JwtService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('login', () => {
    it('retorna access_token para credenciais válidas', async () => {
      usersService.findByNicknameOrEmail.mockResolvedValue(mockUser as any);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await service.login({
        login: 'aivacol',
        password: 'Aivacol@2024',
      });

      expect(result).toEqual({ access_token: 'mocked.jwt.token' });
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(jwtService.sign).toHaveBeenCalledWith({
        sub: mockUser.id,
        nickname: mockUser.nickname,
      });
    });

    it('lança UnauthorizedException quando usuário não existe', async () => {
      usersService.findByNicknameOrEmail.mockResolvedValue(null);

      await expect(
        service.login({ login: 'inexistente', password: 'qualquer' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('lança UnauthorizedException quando senha está errada', async () => {
      usersService.findByNicknameOrEmail.mockResolvedValue(mockUser as any);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.login({ login: 'aivacol', password: 'senha_errada' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});

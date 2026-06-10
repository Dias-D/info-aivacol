import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '../../common/decorators/current-user.decorator';
import { JwtStrategy } from './jwt.strategy';

/** ConfigService mínimo para o construtor da strategy não falhar */
const mockConfig = {
  getOrThrow: jest.fn().mockReturnValue('test-secret-for-unit-tests'),
};

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;

  beforeEach(() => {
    strategy = new JwtStrategy(mockConfig as unknown as ConfigService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('validate', () => {
    it('retorna payload sanitizado quando sub esta preenchido', () => {
      const payload: JwtPayload = { sub: 'user-uuid', nickname: 'aivacol' };

      const result = strategy.validate(payload);

      expect(result).toEqual({ sub: 'user-uuid', nickname: 'aivacol' });
    });

    it('lanca UnauthorizedException quando sub e string vazia', () => {
      const payload: JwtPayload = { sub: '', nickname: 'aivacol' };

      expect(() => strategy.validate(payload)).toThrow(UnauthorizedException);
    });

    it('lanca UnauthorizedException quando payload e nulo', () => {
      expect(() => strategy.validate(null as unknown as JwtPayload)).toThrow(
        UnauthorizedException,
      );
    });

    it('lanca UnauthorizedException quando payload nao tem campo sub', () => {
      expect(() => strategy.validate({} as unknown as JwtPayload)).toThrow(
        UnauthorizedException,
      );
    });
  });
});

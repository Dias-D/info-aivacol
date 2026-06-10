import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from './jwt-auth.guard';

const buildContext = (): ExecutionContext =>
  ({
    getHandler: jest.fn().mockReturnValue({}),
    getClass: jest.fn().mockReturnValue({}),
  }) as unknown as ExecutionContext;

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;
  let reflector: { getAllAndOverride: jest.Mock };

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() };
    guard = new JwtAuthGuard(reflector as unknown as Reflector);
  });

  afterEach(() => jest.clearAllMocks());

  describe('canActivate', () => {
    // Testamos apenas a NOSSA lógica: o curto-circuito de rotas @Public().
    // A delegação ao AuthGuard do Passport (super.canActivate) é framework e
    // está coberta de verdade pelo e2e (rota protegida sem token → 401).
    it('retorna true imediatamente para rotas marcadas com @Public()', () => {
      reflector.getAllAndOverride.mockReturnValue(true);

      const result = guard.canActivate(buildContext());

      expect(result).toBe(true);
    });
  });

  describe('handleRequest', () => {
    it('retorna o usuario quando nao ha erro', () => {
      const user = { sub: 'user-uuid', nickname: 'aivacol' };

      const result = guard.handleRequest(null as unknown as Error, user);

      expect(result).toEqual(user);
    });

    it('lanca UnauthorizedException quando user e null', () => {
      expect(() => guard.handleRequest(null as unknown as Error, null)).toThrow(
        UnauthorizedException,
      );
    });

    it('propaga o erro original quando err esta preenchido', () => {
      const err = new UnauthorizedException('token expirado');

      expect(() => guard.handleRequest(err, null)).toThrow(err);
    });
  });
});

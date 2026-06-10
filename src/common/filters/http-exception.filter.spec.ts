import { HttpException, HttpStatus } from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import { HttpExceptionFilter } from './http-exception.filter';

/** Cria um host falso cujo response encadeia .status().json() */
const buildHost = (url = '/test', method = 'GET') => {
  // Tipamos o payload do json para evitar acesso "unsafe" em json.mock.calls
  const json = jest.fn<void, [Record<string, unknown>]>();
  const status = jest.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({ url, method }),
    }),
  } as unknown as ArgumentsHost;
  return { host, status, json };
};

describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;

  beforeEach(() => {
    filter = new HttpExceptionFilter();
  });

  afterEach(() => jest.clearAllMocks());

  describe('quando a excecao e HttpException', () => {
    it('usa getStatus() e getResponse() da excecao para montar o payload', () => {
      const { host, status, json } = buildHost('/vehicles', 'GET');
      const exception = new HttpException(
        'Recurso nao encontrado',
        HttpStatus.NOT_FOUND,
      );

      filter.catch(exception, host);

      expect(status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: HttpStatus.NOT_FOUND,
          message: 'Recurso nao encontrado',
          path: '/vehicles',
        }),
      );
    });

    it('inclui timestamp ISO no payload', () => {
      const { host, json } = buildHost('/brands', 'POST');
      filter.catch(new HttpException('Conflito', HttpStatus.CONFLICT), host);

      const payload = json.mock.calls[0][0];
      expect(typeof payload.timestamp).toBe('string');
      // Verifica que é uma data ISO válida
      expect(new Date(payload.timestamp as string).getTime()).not.toBeNaN();
    });
  });

  describe('quando a excecao e generica (nao HttpException)', () => {
    it('retorna 500 e mensagem padrao "Internal server error"', () => {
      const { host, status, json } = buildHost('/crash', 'POST');

      filter.catch(new Error('banco fora do ar'), host);

      expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          message: 'Internal server error',
          path: '/crash',
        }),
      );
    });

    it('inclui o path da requisicao no payload generico', () => {
      const { host, json } = buildHost('/algum/path', 'DELETE');
      filter.catch(new TypeError('algo errado'), host);

      const payload = json.mock.calls[0][0];
      expect(payload.path).toBe('/algum/path');
    });
  });
});

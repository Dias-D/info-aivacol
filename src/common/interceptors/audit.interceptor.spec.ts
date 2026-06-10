/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import { CallHandler, ExecutionContext } from '@nestjs/common';
import { of } from 'rxjs';
import { AuditEvent, AuditService } from '../../modules/audit/audit.service';
import { AuditInterceptor } from './audit.interceptor';

const mockAuditService = { record: jest.fn() };

const buildContext = (
  method = 'GET',
  url = '/vehicles',
  user?: object,
): ExecutionContext =>
  ({
    switchToHttp: () => ({
      getRequest: () => ({ method, url, user }),
      getResponse: () => ({ statusCode: 200 }),
    }),
  }) as unknown as ExecutionContext;

const buildHandler = (): CallHandler => ({ handle: () => of('response') });

describe('AuditInterceptor', () => {
  let interceptor: AuditInterceptor;

  beforeEach(() => {
    interceptor = new AuditInterceptor(
      mockAuditService as unknown as AuditService,
    );
    jest.clearAllMocks();
  });

  it('registra o evento de auditoria apos a execucao do handler', (done) => {
    const ctx = buildContext('GET', '/vehicles', {
      sub: 'user-uuid',
      nickname: 'aivacol',
    });

    interceptor.intercept(ctx, buildHandler()).subscribe({
      complete: () => {
        expect(mockAuditService.record).toHaveBeenCalledTimes(1);
        const event = mockAuditService.record.mock.calls[0][0] as AuditEvent;
        expect(event.method).toBe('GET');
        expect(event.path).toBe('/vehicles');
        expect(event.userId).toBe('user-uuid');
        expect(event.eventId).toBeDefined();
        done();
      },
    });
  });

  it('registra com userId null para rotas publicas (sem usuario)', (done) => {
    const ctx = buildContext('GET', '/health');

    interceptor.intercept(ctx, buildHandler()).subscribe({
      complete: () => {
        const event = mockAuditService.record.mock.calls[0][0] as AuditEvent;
        expect(event.userId).toBeNull();
        done();
      },
    });
  });
});

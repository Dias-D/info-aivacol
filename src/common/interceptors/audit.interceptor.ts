import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { randomUUID } from 'crypto';
import { Observable, tap } from 'rxjs';
import type { JwtPayload } from '../decorators/current-user.decorator';
import { AuditService } from '../../modules/audit/audit.service';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly auditService: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: JwtPayload }>();
    const start = Date.now();

    return next.handle().pipe(
      tap(() => {
        const response = context.switchToHttp().getResponse<Response>();

        // fire-and-forget: a auditoria nunca afeta a resposta ao cliente
        this.auditService.record({
          eventId: randomUUID(),
          method: request.method,
          path: request.url,
          userId: request.user?.sub ?? null,
          statusCode: response.statusCode,
          duration: Date.now() - start,
          timestamp: new Date().toISOString(),
        });
      }),
    );
  }
}

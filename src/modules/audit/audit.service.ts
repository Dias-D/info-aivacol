import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AuditEventDocument, AuditEventMongo } from './audit-event.schema';

export interface AuditEvent {
  eventId: string;
  method: string;
  path: string;
  userId: string | null;
  statusCode: number;
  duration: number;
  timestamp: string;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectModel(AuditEventMongo.name)
    private readonly auditModel: Model<AuditEventDocument>,
  ) {}

  /**
   * Entrada fire-and-forget usada pelo interceptor: registra a auditoria sem
   * bloquear nem afetar o fluxo principal. Qualquer falha é tratada em persist.
   */
  record(event: AuditEvent): void {
    void this.persist(event);
  }

  /**
   * Persiste de forma idempotente (upsert por eventId) — reprocessar o mesmo
   * evento não duplica. Falhas de infra são logadas e nunca propagam (ADR-05).
   */
  async persist(event: AuditEvent): Promise<void> {
    try {
      await this.auditModel.findOneAndUpdate(
        { eventId: event.eventId },
        { $setOnInsert: event },
        { upsert: true, new: false },
      );
    } catch (err) {
      this.logger.error(`Audit persist error: ${(err as Error).message}`);
    }
  }
}

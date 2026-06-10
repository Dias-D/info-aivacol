import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditEventMongo } from './audit-event.schema';
import { AuditService } from './audit.service';

const mockEvent = {
  eventId: 'evt-uuid-001',
  method: 'POST',
  path: '/vehicles',
  userId: 'user-uuid',
  statusCode: 201,
  duration: 42,
  timestamp: new Date().toISOString(),
};

const createMockModel = () => ({
  findOneAndUpdate: jest.fn().mockResolvedValue(null),
});

describe('AuditService', () => {
  let service: AuditService;
  let auditModel: ReturnType<typeof createMockModel>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditService,
        {
          provide: getModelToken(AuditEventMongo.name),
          useValue: createMockModel(),
        },
      ],
    }).compile();

    service = module.get(AuditService);
    auditModel = module.get(getModelToken(AuditEventMongo.name));
  });

  afterEach(() => jest.clearAllMocks());

  describe('persist', () => {
    it('persiste evento de auditoria via upsert idempotente', async () => {
      await service.persist(mockEvent);

      expect(auditModel.findOneAndUpdate).toHaveBeenCalledWith(
        { eventId: mockEvent.eventId },
        { $setOnInsert: mockEvent },
        { upsert: true, new: false },
      );
    });

    it('e idempotente: reprocessar o mesmo eventId nao duplica', async () => {
      await service.persist(mockEvent);
      await service.persist(mockEvent);

      expect(auditModel.findOneAndUpdate).toHaveBeenCalledTimes(2);
      const calls = auditModel.findOneAndUpdate.mock.calls as [
        unknown,
        unknown,
        unknown,
      ][];
      expect(calls[0][2]).toEqual({ upsert: true, new: false });
      expect(calls[1][2]).toEqual({ upsert: true, new: false });
    });

    it('nao propaga erro ao persistir — falha silenciosa (ADR-05)', async () => {
      auditModel.findOneAndUpdate.mockRejectedValue(new Error('Mongo down'));

      await expect(service.persist(mockEvent)).resolves.toBeUndefined();
    });
  });

  describe('record', () => {
    it('dispara persist em fire-and-forget e retorna void', () => {
      const persistSpy = jest
        .spyOn(service, 'persist')
        .mockResolvedValue(undefined);

      const result = service.record(mockEvent);

      expect(result).toBeUndefined();
      expect(persistSpy).toHaveBeenCalledWith(mockEvent);
    });
  });
});

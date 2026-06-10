import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

interface LoginResponse {
  access_token: string;
}

interface EntityResponse {
  id: string;
  name?: string;
  renavam?: string;
}

/**
 * Suíte E2E — requer infraestrutura real (SQL Server, Redis, MongoDB)
 * via docker-compose. As variáveis de ambiente são carregadas do .env.
 *
 * Para rodar: npm run test:e2e
 */
describe('E2E — Auth + Vehicles', () => {
  let app: INestApplication;
  let authToken: string;
  let vehicleId: string;
  let modelId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  // ── Auth ──────────────────────────────────────────────────────────────────

  describe('Auth', () => {
    it('GET /health deve retornar 200 sem token', () =>
      request(app.getHttpServer()).get('/health').expect(200));

    it('rota protegida sem token → 401', () =>
      request(app.getHttpServer()).get('/vehicles').expect(401));

    it('POST /auth/login com credenciais inválidas → 401', () =>
      request(app.getHttpServer())
        .post('/auth/login')
        .send({ login: 'aivacol', password: 'senha_errada' })
        .expect(401));

    it('POST /auth/login com credenciais corretas → token', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ login: 'aivacol', password: 'Aivacol@2024' })
        .expect(200);

      const body = res.body as LoginResponse;
      expect(body.access_token).toBeDefined();
      authToken = body.access_token;
    });

    it('rota protegida com token → 200', () =>
      request(app.getHttpServer())
        .get('/vehicles')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200));
  });

  // ── Models ────────────────────────────────────────────────────────────────

  describe('Models', () => {
    it('POST /models cria model', async () => {
      const res = await request(app.getHttpServer())
        .post('/models')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Civic E2E' })
        .expect(201);

      const body = res.body as EntityResponse;
      expect(body.id).toBeDefined();
      expect(body.name).toBe('Civic E2E');
      modelId = body.id;
    });

    it('POST /models com payload inválido → 400', () =>
      request(app.getHttpServer())
        .post('/models')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'x' })
        .expect(400));
  });

  // ── Vehicles + Cache ──────────────────────────────────────────────────────

  describe('Vehicles', () => {
    it('POST /vehicles cria veículo', async () => {
      const res = await request(app.getHttpServer())
        .post('/vehicles')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          license_plate: 'TST1E2E',
          chassis: 'E2ECHASSIS00001',
          renavam: '00000000001',
          year: 2023,
          model_id: modelId,
        })
        .expect(201);

      const body = res.body as EntityResponse;
      expect(body.id).toBeDefined();
      vehicleId = body.id;
    });

    it('GET /vehicles/:id retorna veículo (1ª leitura — banco)', () =>
      request(app.getHttpServer())
        .get(`/vehicles/${vehicleId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)
        .expect((res) =>
          expect((res.body as EntityResponse).id).toBe(vehicleId),
        ));

    it('GET /vehicles/:id retorna veículo (2ª leitura — cache)', () =>
      request(app.getHttpServer())
        .get(`/vehicles/${vehicleId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)
        .expect((res) =>
          expect((res.body as EntityResponse).id).toBe(vehicleId),
        ));

    it('POST /vehicles com placa duplicada → 409', () =>
      request(app.getHttpServer())
        .post('/vehicles')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          license_plate: 'TST1E2E',
          chassis: 'E2ECHASSIS00002',
          renavam: '00000000002',
          year: 2023,
          model_id: modelId,
        })
        .expect(409));

    it('GET /vehicles/:id com id inexistente → 404', () =>
      request(app.getHttpServer())
        .get('/vehicles/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404));

    it('PATCH /vehicles/:id atualiza renavam', () =>
      request(app.getHttpServer())
        .patch(`/vehicles/${vehicleId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ renavam: '99999999999' })
        .expect(200)
        .expect((res) =>
          expect((res.body as EntityResponse).renavam).toBe('99999999999'),
        ));

    it('DELETE /vehicles/:id remove veículo → 204', () =>
      request(app.getHttpServer())
        .delete(`/vehicles/${vehicleId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(204));

    it('GET /vehicles/:id após delete → 404', () =>
      request(app.getHttpServer())
        .get(`/vehicles/${vehicleId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404));
  });
});

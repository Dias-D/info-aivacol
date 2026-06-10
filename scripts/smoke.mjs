#!/usr/bin/env node
/**
 * Smoke test "de verdade": exercita a API rodando (boot real) via HTTP.
 * Cobre o caminho que nenhum teste unitário pega — a app sobe? o banco conecta?
 * o seed funciona? os CRUDs respondem? o cache e as regras de negócio valem?
 *
 * Uso: node scripts/smoke.mjs            (assume http://localhost:3000)
 *      BASE_URL=http://host:porta node scripts/smoke.mjs
 *
 * Requer a app no ar com seed do usuário aivacol executado.
 */
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const CRED = { login: 'aivacol', password: 'Aivacol@2024' };

let passed = 0;
let failed = 0;

function ok(name) {
  passed++;
  console.log(`  \x1b[32m✓\x1b[0m ${name}`);
}
function ko(name, detail) {
  failed++;
  console.log(`  \x1b[31m✗\x1b[0m ${name}\n      → ${detail}`);
}

async function req(method, path, { token, body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* sem corpo */
  }
  return { status: res.status, data };
}

async function expectStatus(name, promise, expected) {
  try {
    const { status, data } = await promise;
    if (status === expected) {
      ok(`${name} (${status})`);
      return data;
    }
    ko(name, `esperado ${expected}, veio ${status}: ${JSON.stringify(data)}`);
    return data;
  } catch (err) {
    ko(name, err.message);
    return null;
  }
}

async function main() {
  console.log(`\n🔥 Smoke test — ${BASE}\n`);

  // 1. Health (público)
  console.log('Infra & boot');
  const health = await expectStatus('GET /health', req('GET', '/health'), 200);
  if (health?.database !== 'connected') {
    ko('banco conectado', `database = ${JSON.stringify(health?.database)}`);
  } else {
    ok('banco conectado');
  }

  // 2. Segurança
  console.log('\nSegurança');
  await expectStatus('rota protegida sem token → 401', req('GET', '/vehicles'), 401);
  await expectStatus(
    'login inválido → 401',
    req('POST', '/auth/login', { body: { login: 'aivacol', password: 'errada' } }),
    401,
  );
  const login = await expectStatus(
    'login válido → 200',
    req('POST', '/auth/login', { body: CRED }),
    200,
  );
  const token = login?.access_token;
  if (!token) {
    ko('token recebido', 'sem access_token — abortando CRUDs');
    return finish();
  }
  ok('token recebido');

  // 3. Models
  console.log('\nCRUD Models');
  const model = await expectStatus(
    'POST /models → 201',
    req('POST', '/models', { token, body: { name: `Civic ${Date.now()}` } }),
    201,
  );
  await expectStatus(
    'POST /models inválido → 400',
    req('POST', '/models', { token, body: { name: 'x' } }),
    400,
  );

  // 4. Vehicles + cache + regras
  console.log('\nCRUD Vehicles + cache + regras');
  const plate = `SMK${Math.floor(Math.random() * 9000 + 1000)}`;
  const vehicle = await expectStatus(
    'POST /vehicles → 201',
    req('POST', '/vehicles', {
      token,
      body: {
        license_plate: plate,
        chassis: `CHS${Date.now()}`,
        renavam: '12345678901',
        year: 2023,
        model_id: model?.id,
      },
    }),
    201,
  );
  await expectStatus(
    'GET /vehicles/:id (1ª leitura — banco)',
    req('GET', `/vehicles/${vehicle?.id}`, { token }),
    200,
  );
  await expectStatus(
    'GET /vehicles/:id (2ª leitura — cache)',
    req('GET', `/vehicles/${vehicle?.id}`, { token }),
    200,
  );
  await expectStatus(
    'placa duplicada → 409',
    req('POST', '/vehicles', {
      token,
      body: {
        license_plate: plate,
        chassis: `CHS2${Date.now()}`,
        renavam: '99999999999',
        year: 2023,
        model_id: model?.id,
      },
    }),
    409,
  );
  await expectStatus(
    'model_id inexistente → 404',
    req('POST', '/vehicles', {
      token,
      body: {
        license_plate: `ZZZ${Math.floor(Math.random() * 9000 + 1000)}`,
        chassis: `CHS3${Date.now()}`,
        renavam: '88888888888',
        year: 2023,
        model_id: '00000000-0000-0000-0000-000000000000',
      },
    }),
    404,
  );
  await expectStatus(
    'GET /vehicles paginado → 200',
    req('GET', '/vehicles?page=1&limit=10', { token }),
    200,
  );
  await expectStatus(
    'PATCH /vehicles/:id → 200',
    req('PATCH', `/vehicles/${vehicle?.id}`, { token, body: { renavam: '11111111111' } }),
    200,
  );

  // 5. Brands + associação (bônus)
  console.log('\nCRUD Brands + associação');
  const brand = await expectStatus(
    'POST /brands → 201',
    req('POST', '/brands', { token, body: { name: `Toyota ${Date.now()}` } }),
    201,
  );
  await expectStatus(
    'POST /brands/:id/models/:modelId (associar) → 201',
    req('POST', `/brands/${brand?.id}/models/${model?.id}`, { token }),
    201,
  );

  // Enriquecimento: o GET do model traz SÓ o objeto brand (sem a FK brandId)
  const enriched = await req('GET', `/models/${model?.id}`, { token });
  if (
    enriched.data?.brand?.id === brand?.id &&
    enriched.data?.brandId === undefined
  ) {
    ok('GET /models/:id traz só o objeto brand (sem brandId redundante)');
  } else {
    ko(
      'GET /models/:id traz só o objeto brand',
      `brand=${JSON.stringify(enriched.data?.brand)} brandId=${JSON.stringify(enriched.data?.brandId)}`,
    );
  }

  await expectStatus(
    'DELETE /brands/:id/models/:modelId (desassociar) → 200',
    req('DELETE', `/brands/${brand?.id}/models/${model?.id}`, { token }),
    200,
  );

  // 6. Limpeza
  console.log('\nLimpeza');
  await expectStatus(
    'DELETE /vehicles/:id → 204',
    req('DELETE', `/vehicles/${vehicle?.id}`, { token }),
    204,
  );

  finish();
}

function finish() {
  console.log(`\n${'─'.repeat(40)}`);
  const total = passed + failed;
  if (failed === 0) {
    console.log(`\x1b[32m✓ Smoke test OK — ${passed}/${total} checagens passaram\x1b[0m\n`);
    process.exit(0);
  } else {
    console.log(`\x1b[31m✗ ${failed} de ${total} checagens falharam\x1b[0m\n`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Erro fatal no smoke test:', err);
  process.exit(1);
});

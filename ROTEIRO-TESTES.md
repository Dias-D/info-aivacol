# Roteiro de Testes de Aceitação (via Swagger)

Validação pela ótica do **usuário**: enquanto os testes automatizados (`npm run
test` / `test:e2e` / `smoke`) provam o código, este roteiro prova que o usuário
**consegue fazer o que precisa** — e recebe o **erro certo** quando algo está
errado. É o "check duplo" manual dos mesmos cenários.

## Como usar

1. Suba a aplicação: `docker compose up --build` (ou o modo dev do README).
2. Abra **http://localhost:3000/docs**.
3. Faça a **Suíte 0** primeiro (login + Authorize).
4. Siga as suítes na ordem. Onde aparecer `<…>`, **copie o `id`** retornado num
   passo anterior e cole.
5. Em cada endpoint: **Try it out** → ajuste o Body → **Execute** → confira
   *Code* e *Response body*. Marque `[ ]` → `[x]`.

**Legenda:** 🟢 caminho feliz · 🔴 erro esperado
**Observação:** o Body de veículo usa `snake_case` (`license_plate`, `model_id`);
as **respostas** vêm em `camelCase` (`licensePlate`, `modelId`, `createdBy`,
`createdAt`, `updatedAt`).
**Credenciais do seed:** `login: aivacol` · `password: Aivacol@2024`

---

## Suíte 0 — Setup & Login

### 🟢 CT-0.1 — Login com credenciais válidas
- **Objetivo:** obter o token para usar a API.
- **Passos:** `POST /auth/login` → Body `{ "login": "aivacol", "password": "Aivacol@2024" }`
- **Esperado:** `200 OK`; corpo `{ "access_token": "eyJ..." }`.
- [ ] Passou

### 🟢 CT-0.2 — Autorizar no Swagger
- **Objetivo:** liberar as rotas protegidas na UI.
- **Passos:** copie o `access_token`; clique em **Authorize** (topo) e cole; **Authorize** → **Close**.
- **Esperado:** o cadeado dos endpoints fica fechado; as próximas chamadas vão autenticadas.
- [ ] Passou

### 🔴 CT-0.3 — Login com senha errada
- **Passos:** `POST /auth/login` → Body `{ "login": "aivacol", "password": "errada" }`
- **Esperado:** `401 Unauthorized`.
- [ ] Passou

### 🔴 CT-0.4 — Login com campo faltando
- **Passos:** `POST /auth/login` → Body `{ "login": "aivacol" }`
- **Esperado:** `400 Bad Request` (validação: `password` é obrigatório).
- [ ] Passou

---

## Suíte 1 — Segurança (JWT global)

### 🔴 CT-1.1 — Rota protegida sem token
- **Objetivo:** confirmar que a API é fechada por default.
- **Passos:** clique em **Authorize → Logout** (ou use uma aba anônima); `GET /vehicles`.
- **Esperado:** `401 Unauthorized`.
- [ ] Passou

### 🟢 CT-1.2 — Rota protegida com token
- **Passos:** refaça o Authorize (CT-0.2); `GET /vehicles`.
- **Esperado:** `200 OK` (lista paginada).
- [ ] Passou

### 🟢 CT-1.3 — Rota pública sem token
- **Passos:** `GET /health` (mesmo sem autorizar).
- **Esperado:** `200 OK`; corpo `{ "status": "ok", "database": "connected" }`.
- [ ] Passou

---

## Suíte 2 — Models (CRUD)

### 🟢 CT-2.1 — Criar model
- **Passos:** `POST /models` → Body `{ "name": "Civic" }`
- **Esperado:** `201 Created`; corpo com `id`, `name`, `createdBy`, `createdAt`, `updatedAt`.
  **Anote o `id`** → `<MODEL_ID>`.
- [ ] Passou

### 🔴 CT-2.2 — Criar com nome curto (validação)
- **Passos:** `POST /models` → Body `{ "name": "x" }`
- **Esperado:** `400 Bad Request` (`name` exige no mínimo 2 caracteres).
- [ ] Passou

### 🔴 CT-2.3 — Criar com campo não permitido
- **Passos:** `POST /models` → Body `{ "name": "Corolla", "hacker": true }`
- **Esperado:** `400 Bad Request` (campo `hacker` não é permitido — `forbidNonWhitelisted`).
- [ ] Passou

### 🟢 CT-2.4 — Listar models
- **Passos:** `GET /models`
- **Esperado:** `200 OK`; array contendo o model criado.
- [ ] Passou

### 🟢 CT-2.5 — Buscar model por id (resposta enriquecida)
- **Passos:** `GET /models/<MODEL_ID>`
- **Esperado:** `200 OK`. A marca é exposta **só pelo objeto `brand`** (sem a FK
  `brandId` redundante): objeto completo quando há marca associada, ou
  `brand: null` — veja na prática após a Suíte 4 (associação).
- [ ] Passou

### 🔴 CT-2.6 — Buscar model inexistente
- **Passos:** `GET /models/00000000-0000-0000-0000-000000000000`
- **Esperado:** `404 Not Found`.
- [ ] Passou

### 🟢 CT-2.7 — Atualizar model
- **Passos:** `PATCH /models/<MODEL_ID>` → Body `{ "name": "Civic 2025" }`
- **Esperado:** `200 OK`; `name` atualizado; `updatedAt` maior que `createdAt`.
- [ ] Passou

### 🟢 CT-2.8 — Remover model (use um descartável)
- **Passos:** crie um model `{ "name": "Descartavel" }`, copie o `id`; `DELETE /models/<id>`.
- **Esperado:** `204 No Content`. (Mantenha o `<MODEL_ID>` da CT-2.1 para a Suíte 3.)
- [ ] Passou

---

## Suíte 3 — Vehicles (CRUD + cache + regras)

### 🟢 CT-3.1 — Registrar veículo
- **Passos:** `POST /vehicles` → Body:
  ```json
  { "license_plate": "ABC1D23", "chassis": "CHASSI0001", "renavam": "12345678901", "year": 2023, "model_id": "<MODEL_ID>" }
  ```
- **Esperado:** `201 Created`; corpo com `id`, `licensePlate`, `modelId`, `createdBy`.
  **Anote o `id`** → `<VEHICLE_ID>`.
- [ ] Passou

### 🔴 CT-3.2 — Placa fora do formato
- **Passos:** `POST /vehicles` com `"license_plate": "PLACA-INVALIDA"` (demais campos válidos).
- **Esperado:** `400 Bad Request`; mensagem sobre formato Mercosul (`ABC1D23`) ou antigo (`ABC1234`).
- [ ] Passou

### 🔴 CT-3.3 — `model_id` inexistente
- **Passos:** `POST /vehicles` com placa nova válida e `"model_id": "00000000-0000-0000-0000-000000000000"`.
- **Esperado:** `404 Not Found` (o model referenciado não existe).
- [ ] Passou

### 🔴 CT-3.4 — Placa duplicada
- **Pré-condição:** CT-3.1 já criou `ABC1D23`.
- **Passos:** `POST /vehicles` com `"license_plate": "ABC1D23"`, `"chassis": "CHASSI9999"` (resto válido).
- **Esperado:** `409 Conflict`; mensagem "Placa ABC1D23 já cadastrada".
- [ ] Passou

### 🔴 CT-3.5 — Chassi duplicado
- **Passos:** `POST /vehicles` com `"license_plate": "XYZ4K56"`, `"chassis": "CHASSI0001"` (o mesmo da CT-3.1).
- **Esperado:** `409 Conflict`; mensagem sobre chassi já cadastrado.
- [ ] Passou

### 🟢 CT-3.6 — Consultar por id (1ª leitura — banco)
- **Passos:** `GET /vehicles/<VEHICLE_ID>`
- **Esperado:** `200 OK`; o veículo correto.
- [ ] Passou

### 🟢 CT-3.7 — Consultar por id (2ª leitura — cache)
- **Objetivo:** a 2ª leitura vem do cache Redis (mesma resposta).
- **Passos:** `GET /vehicles/<VEHICLE_ID>` novamente.
- **Esperado:** `200 OK`; corpo idêntico ao da CT-3.6.
- [ ] Passou

### 🟢 CT-3.8 — Listagem paginada
- **Passos:** `GET /vehicles` com `page=1` e `limit=10`.
- **Esperado:** `200 OK`; corpo `{ "data": [...], "total": N, "page": 1, "limit": 10 }`.
- [ ] Passou

### 🟢 CT-3.9 — Atualizar veículo
- **Passos:** `PATCH /vehicles/<VEHICLE_ID>` → Body `{ "renavam": "99999999999" }`
- **Esperado:** `200 OK`; `renavam` atualizado.
- [ ] Passou

### 🔴 CT-3.10 — Atualizar para uma placa já usada
- **Pré-condição:** exista outro veículo com placa `XYZ4K56` (crie um se necessário).
- **Passos:** `PATCH /vehicles/<VEHICLE_ID>` → Body `{ "license_plate": "XYZ4K56" }`
- **Esperado:** `409 Conflict` (a regra de placa única vale também no update).
- [ ] Passou

### 🟢 CT-3.11 — Remover veículo
- **Passos:** `DELETE /vehicles/<VEHICLE_ID>`
- **Esperado:** `204 No Content`.
- [ ] Passou

### 🔴 CT-3.12 — Consultar veículo removido
- **Passos:** `GET /vehicles/<VEHICLE_ID>`
- **Esperado:** `404 Not Found` (e o cache foi invalidado na remoção).
- [ ] Passou

---

## Suíte 4 — Brands (CRUD + associação) · bônus

### 🟢 CT-4.1 — Criar marca
- **Passos:** `POST /brands` → Body `{ "name": "Toyota" }`
- **Esperado:** `201 Created`; **anote o `id`** → `<BRAND_ID>`.
- [ ] Passou

### 🔴 CT-4.2 — Nome de marca duplicado
- **Passos:** `POST /brands` → Body `{ "name": "Toyota" }` (de novo).
- **Esperado:** `409 Conflict`; mensagem 'Marca "Toyota" já existe'.
- [ ] Passou

### 🔴 CT-4.3 — Nome de marca curto
- **Passos:** `POST /brands` → Body `{ "name": "T" }`
- **Esperado:** `400 Bad Request` (mínimo 2 caracteres).
- [ ] Passou

### 🟢 CT-4.4 — Listar marcas
- **Passos:** `GET /brands`
- **Esperado:** `200 OK`; lista ordenada por nome.
- [ ] Passou

### 🟢 CT-4.5 — Buscar marca por id (com seus models)
- **Passos:** `GET /brands/<BRAND_ID>`
- **Esperado:** `200 OK`; corpo com `models` (array, vazio até associarmos).
- [ ] Passou

### 🟢 CT-4.6 — Atualizar marca
- **Passos:** `PATCH /brands/<BRAND_ID>` → Body `{ "name": "Toyota BR" }`
- **Esperado:** `200 OK`; nome atualizado.
- [ ] Passou

### 🟢 CT-4.7 — Associar um model à marca
- **Passos:** `POST /brands/<BRAND_ID>/models/<MODEL_ID>`
- **Esperado:** `201 Created`; o model retorna com `brandId` = `<BRAND_ID>`.
- [ ] Passou

### 🟢 CT-4.8 — Confirmar associação
- **Passos:** `GET /brands/<BRAND_ID>`
- **Esperado:** `200 OK`; `models` agora contém o model associado.
- [ ] Passou

### 🟢 CT-4.9 — Desassociar o model
- **Passos:** `DELETE /brands/<BRAND_ID>/models/<MODEL_ID>`
- **Esperado:** `200 OK`; o model retorna com `brandId` = `null`.
- [ ] Passou

### 🔴 CT-4.10 — Associar model inexistente
- **Passos:** `POST /brands/<BRAND_ID>/models/00000000-0000-0000-0000-000000000000`
- **Esperado:** `404 Not Found`.
- [ ] Passou

### 🟢 CT-4.11 — Remover marca
- **Passos:** `DELETE /brands/<BRAND_ID>`
- **Esperado:** `204 No Content`.
- [ ] Passou

---

## Suíte 5 — Metadados (obrigatório)

### 🟢 CT-5.1 — Metadados presentes em toda criação
- **Objetivo:** confirmar a padronização da modelagem.
- **Passos:** em qualquer `201` das suítes 2–4, observe o corpo.
- **Esperado:** sempre há `createdAt`, `updatedAt` e `createdBy`.
- [ ] Passou

### 🟢 CT-5.2 — `createdBy` aponta para o usuário autenticado
- **Objetivo:** rastreabilidade (ADR-02).
- **Passos:** compare o `createdBy` de um registro criado com o `sub` do seu token
  (decodifique o JWT em jwt.io, ou confie que é o id do `aivacol`).
- **Esperado:** `createdBy` = id do usuário `aivacol`.
- [ ] Passou

---

## Rastreabilidade (o "check duplo")

Cada caso manual tem um equivalente automatizado — mesma regra, lente diferente:

| Roteiro (Swagger, usuário) | Automatizado (código) |
|---|---|
| CT-0.1 / 0.3 (login) | `auth.service.spec`, smoke "login válido/ inválido" |
| CT-1.1 / 1.2 (JWT) | e2e "rota protegida sem/ com token", smoke |
| CT-2.x (models) | `models.service.spec`, smoke "CRUD Models" |
| CT-3.2/3.3/3.4/3.5 (regras vehicles) | `vehicles.service.spec` (placa/chassi/FK), smoke |
| CT-3.6/3.7 (cache) | `vehicles.service.spec` (hit/miss), e2e "1ª/2ª leitura" |
| CT-3.10 (placa única no update) | `vehicles.service.spec` "revalida unicidade no update" |
| CT-4.2/4.7/4.9 (brands) | `brands.service.spec`, smoke "Brands + associação" |
| CT-5.x (metadados) | `BaseEntity`, validado no banco durante o smoke |

> Se um caso manual falhar mas o automatizado passar (ou vice-versa), é um sinal
> valioso — investigue a diferença entre o comportamento esperado pelo código e
> o esperado pelo usuário.

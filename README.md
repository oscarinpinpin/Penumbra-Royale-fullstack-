# Penumbra Royale — Arquitectura de Microservicios

Juego RTS de horror (estilo Clash Royale) reestructurado como un **sistema
distribuido de microservicios**: un frontend en **React**, un **BFF** que unifica
la API y hospeda el tiempo real, y **dos microservicios** en **lenguajes distintos**
(Java y Node) con persistencia en **PostgreSQL** (JPA y procedimientos almacenados).

## 1. Diagrama de la solución

```
                         ┌─────────────────────────────┐
   Navegador  ───────▶   │  BFF  (Node/Express, :8080) │   Backend For Frontend
   (React SPA)           │  · sirve el SPA React        │   · punto único de entrada
                         │  · agrega los microservicios │   · patrón API Gateway
                         └───────┬───────────────┬──────┘
                                 │ REST          │ REST
                 ┌───────────────▼──┐        ┌───▼────────────────────┐
                 │  game-service     │        │  progression-service    │
                 │  Java 21 + Spring │        │  Node + Express          │
                 │  Boot + Spring    │        │  · oro, trofeos, cofres  │
                 │  Data JPA (:8081) │        │  · niveles de carta      │
                 │  · cuentas        │        │  · ligas (:8082)         │
                 │  · partidas/rank  │        └───────────┬─────────────┘
                 │  · PROC. ALMAC.   │                    │
                 └─────────┬─────────┘                    │
                           │  JPA/SQL                      │  SQL
                           └───────────┬──────────────────┘
                              ┌────────▼─────────┐
                              │   PostgreSQL      │  esquema game / progression
                              │   (:5432)         │  + FUNCIÓN y PROCEDIMIENTO
                              └───────────────────┘        ALMACENADO
```

### ¿Por qué estos microservicios? (técnica de ideación: descomposición por dominio)

Se aplicó **Domain-Driven Decomposition**: se identificaron dos *bounded contexts*
con ciclos de vida y datos independientes, por eso son microservicios separados:

- **game-service (identidad + resultados competitivos):** cuentas y ranking. Es el
  dominio con reglas de integridad fuertes y consultas agregadas → se implementó en
  **Java + Spring Boot + JPA** (tipado fuerte, transacciones, madurez del ecosistema).
- **progression-service (economía del jugador):** oro, cofres, colección y ligas.
  Es un dominio de estado mutable por jugador, ágil → **Node + Express** (iteración
  rápida, JSON nativo).

El **BFF** existe porque el frontend necesita una sola API cohesionada y no debe
conocer la topología interna: agrega en una llamada lo que de otro modo serían
varias (p. ej. registrar partida = persistir en game-service **y** premiar en
progression-service).

## 2. Requisitos de la rúbrica y dónde se cumplen

| # | Requisito | Implementación |
|---|-----------|----------------|
| 1 | Microservicios: **BFF + 2 microservicios** | [`bff/`](bff), [`services/game-service/`](services/game-service), [`services/progression-service/`](services/progression-service) |
| 2 | Frontend **framework moderno** + backend en **distintos lenguajes** | React ([`frontend/`](frontend)) · backend en **Java** y **Node** |
| 3 | Integración **REST** + persistencia **JPA o SPs** | REST en todos; **JPA** (Spring Data) + **PROCEDIMIENTO/FUNCIÓN ALMACENADA** [`db/init.sql`](db/init.sql) |
| 4 | Pruebas unitarias **≥60%** + patrones | JUnit+JaCoCo **88.6%** · Vitest **96.2%** (progression) / **84%** (BFF) / **82%** (frontend) |

## 3. Patrones de diseño aplicados

| Patrón | Dónde |
|--------|-------|
| **BFF / API Gateway** | [`bff/src/api/gateway.js`](bff/src/api/gateway.js) — enruta y **agrega** los microservicios |
| **Repository** | `ScoreRepository`/`UserRepository` (Spring Data JPA) · `progressRepository.js` |
| **DTO** | `dto/*.java` (records) · respuestas normalizadas del progression-service |
| **Service Layer** | `ScoreService`/`AccountService` · `progressionService.js` |
| **Strategy** | `ScoreCalculator` (fórmula de puntuación intercambiable) |
| **Factory** | `ScoreFactory` (Java) · `chestFactory.js` (botín de cofres, RNG inyectable) |
| **Singleton (gestionado)** | `SessionStore` (Spring bean) · `audio` (Web Audio del cliente) |
| **Dependency Injection** | Spring (constructor injection) · inyección de `pool`/`fetch` en Node para testear |

## 4. Cómo ejecutar

### Todo junto (Docker Compose)
```bash
cd penumbra
docker compose up --build      # postgres + game-service + progression-service + bff
# Abrir http://localhost:8080
```

### Desarrollo local (sin Docker, cada servicio por separado)
```bash
# 1) PostgreSQL (o docker run) con el esquema db/init.sql
# 2) game-service
cd services/game-service && mvn spring-boot:run           # :8081
# 3) progression-service
cd services/progression-service && npm install && npm start   # :8082
# 4) BFF
cd bff && npm install && GAME_URL=http://localhost:8081 PROGRESSION_URL=http://localhost:8082 npm start  # :8080
# 5) frontend (Vite dev con proxy al BFF)
cd frontend && npm install && npm run dev                 # :5173
```

## 5. Pruebas y cobertura

```bash
# game-service (Java): JUnit + JaCoCo (falla si <60%)
cd services/game-service && mvn verify        # -> target/site/jacoco/index.html

# progression-service (Node)
cd services/progression-service && npm run coverage

# BFF (Node)
cd bff && npm run coverage

# frontend (React)
cd frontend && npm run coverage
```

| Componente | Framework | Tests | Cobertura líneas |
|-----------|-----------|-------|------------------|
| game-service | JUnit 5 + Spring Test + H2 | 14 | **88.6%** |
| progression-service | Vitest + pg-mem | 10 | **96.2%** |
| bff | Vitest + supertest | 5 | **84.2%** |
| frontend | Vitest + Testing Library | 13 | **82.3%** |

> Las pruebas no dependen de una BD real: el game-service usa **H2** y el
> progression-service usa **pg-mem** (PostgreSQL en memoria), con inyección de
> dependencias para aislar la persistencia.

## 6. Estructura

```
penumbra/
├─ docker-compose.yml            orquestación
├─ db/init.sql                   esquema + FUNCIÓN y PROCEDIMIENTO ALMACENADO
├─ frontend/                     React + Vite (SPA + motor del juego)
├─ bff/                          Backend For Frontend (Express + agregación)
└─ services/
   ├─ game-service/              Java + Spring Boot + JPA  (cuentas, ranking)
   └─ progression-service/       Node + Express + pg       (oro, cofres, ligas)
```

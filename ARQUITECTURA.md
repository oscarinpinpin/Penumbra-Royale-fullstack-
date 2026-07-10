# 🏛️ Penumbra Royale — Arquitectura completa y guía de TODA la configuración

Documento de referencia: qué es cada pieza, **dónde vive cada configuración** y **qué controla**.

---

## 1. Vista general

```
                          http://localhost:8080
   ┌──────────────┐        (único punto de entrada)
   │  Navegador   │ ─────────────▶  ┌───────────────────────────┐
   │ (React SPA)  │                 │  BFF  ·  Node/Express :8080│
   └──────────────┘  ◀───────────── │  · sirve el SPA (build)    │
                                    │  · /api → microservicios   │
                                    │  · AGREGA respuestas       │
                                    └───────┬───────────┬────────┘
                              /api/register  │           │ /api/progress
                              /api/scores…    │           │ /api/progress/*
                                    ┌─────────▼──┐   ┌────▼─────────────────┐
                                    │game-service│   │progression-service    │
                                    │Java+JPA:8081│  │Node+Express :8082     │
                                    └──────┬─────┘   └─────────┬─────────────┘
                                           │ JPA/SQL           │ SQL (pg)
                                           └────────┬──────────┘
                                          ┌─────────▼──────────┐
                                          │  PostgreSQL :5432   │
                                          │  esquema game       │  (cuentas, scores + SP)
                                          │  esquema progression│  (oro, cofres, ligas)
                                          └─────────────────────┘
```

**Puertos:** BFF `8080` (el que abres) · game-service `8081` · progression-service `8082` · PostgreSQL `5432`.
**Regla de oro:** el navegador SOLO habla con el BFF; el BFF habla con los microservicios por su **nombre de red** (`game-service`, `progression-service`); cada microservicio habla con su **esquema** de PostgreSQL.

---

## 2. Configuración de INFRAESTRUCTURA (orquestación, puertos, conexiones)

| Qué | Archivo | Qué controla |
|---|---|---|
| **Orquestación de todo** | [`docker-compose.yml`](docker-compose.yml) | Define los 4 contenedores, sus **puertos**, **variables de entorno**, dependencias y el volumen de datos de Postgres. **Aquí se cambian puertos y credenciales.** |
| **Imagen del BFF + build del frontend** | [`bff/Dockerfile`](bff/Dockerfile) | Etapa 1: compila React (`npm run build`). Etapa 2: Node que sirve el SPA. Fija `STATIC_DIR=/app/public`. |
| **Imagen game-service** | [`services/game-service/Dockerfile`](services/game-service/Dockerfile) | Multi-etapa: Maven compila el `.jar` → imagen JRE que lo ejecuta. |
| **Imagen progression-service** | [`services/progression-service/Dockerfile`](services/progression-service/Dockerfile) | Node Alpine, instala deps y ejecuta `src/index.js`. |
| **Exclusiones de build** | `.dockerignore` (raíz y por servicio) | Evita copiar `node_modules`, `target`, `dist` a las imágenes. |

### Variables de entorno (definidas en `docker-compose.yml`)
```yaml
postgres:            POSTGRES_DB/USER/PASSWORD = penumbra
game-service:        DB_HOST=postgres  DB_PORT=5432  DB_NAME=penumbra  DB_USER=penumbra  DB_PASSWORD=penumbra
progression-service: DB_HOST=postgres  DB_PORT=5432  DB_NAME=penumbra  DB_USER=penumbra  DB_PASSWORD=penumbra
bff:                 PORT=8080  GAME_URL=http://game-service:8081  PROGRESSION_URL=http://progression-service:8082
```

---

## 3. Configuración de la BASE DE DATOS

| Qué | Archivo | Qué controla |
|---|---|---|
| **Esquema + tablas + PROCEDIMIENTO ALMACENADO** | [`db/init.sql`](db/init.sql) | Crea el esquema `game` (tablas `users`, `scores`) y `progression` (tabla `progress`), la **función `game.fn_rank_of`** y el **procedimiento `game.sp_register_score`**. Se ejecuta **una sola vez** al crear el contenedor de Postgres. |

> Si cambias `init.sql` y ya existía la BD, hay que recrearla: `docker compose down -v` (borra el volumen) y `docker compose up --build`.

---

## 4. Configuración del MICROSERVICIO JAVA (game-service)

| Qué | Archivo | Qué controla |
|---|---|---|
| **Dependencias + build + cobertura** | [`services/game-service/pom.xml`](services/game-service/pom.xml) | Spring Boot 3.3.5, Java 21, dependencias (web, JPA, validación, driver Postgres, H2 de test) y **JaCoCo con el umbral del 60%** (falla el build si baja). |
| **Config de producción (Postgres)** | [`.../resources/application.yml`](services/game-service/src/main/resources/application.yml) | `server.port: 8081`, URL JDBC a Postgres (usa `DB_HOST/PORT/NAME/USER/PASSWORD`), `ddl-auto: none` (las tablas vienen de `init.sql`), `default_schema: game`. |
| **Config de PRUEBAS (H2)** | [`.../test/resources/application-test.yml`](services/game-service/src/test/resources/application-test.yml) | Usa **H2 en memoria** con `ddl-auto: create-drop` para que los tests no necesiten Postgres real. |

**Dónde está la lógica (por si quieres tocarla):**
- Fórmula de puntuación → `service/DefaultScoreCalculator.java` (patrón **Strategy**).
- Reglas de validación de partida → `service/ScoreFactory.java` (patrón **Factory**; clamps, dificultad 0–2, etc.).
- Seguridad de contraseñas → `service/PasswordHasher.java` (PBKDF2) y sesiones → `service/SessionStore.java`.

---

## 5. Configuración del MICROSERVICIO NODE (progression-service)

| Qué | Archivo | Qué controla |
|---|---|---|
| **Dependencias + scripts** | [`services/progression-service/package.json`](services/progression-service/package.json) | `express`, `pg`; scripts `start`, `test`, `coverage`. |
| **Conexión a la BD + puerto** | [`.../src/index.js`](services/progression-service/src/index.js) | Crea el `pool` de PostgreSQL con `DB_HOST/PORT/NAME/USER/PASSWORD`; escucha en `PORT` (por defecto **8082**). |
| **Cobertura de tests** | [`.../vitest.config.js`](services/progression-service/vitest.config.js) | Umbrales de cobertura (≥60%); excluye `index.js`. |
| **Reglas de progresión (autoridad)** | [`.../src/config/progression.js`](services/progression-service/src/config/progression.js) | **Oro/trofeos por partida, cofres, niveles y ligas** en el SERVIDOR (fuente de verdad). |

---

## 6. Configuración del BFF (Node/Express)

| Qué | Archivo | Qué controla |
|---|---|---|
| **Puerto + URLs de los microservicios** | [`bff/src/config.js`](bff/src/config.js) | `PORT` (8080), `GAME_URL`, `PROGRESSION_URL`, `STATIC_DIR` (carpeta del SPA a servir). |
| **Enrutado + AGREGACIÓN** | [`bff/src/api/gateway.js`](bff/src/api/gateway.js) | Mapea cada ruta `/api/*` a su microservicio. **Aquí está la agregación** de `/api/scores` (game + progression en una respuesta). |
| **Servir el SPA + errores** | [`bff/src/app.js`](bff/src/app.js) | Sirve el build de React desde `STATIC_DIR` con fallback a `index.html`. |
| **Cobertura** | [`bff/vitest.config.js`](bff/vitest.config.js) | Umbrales de cobertura del BFF. |

---

## 7. Configuración del FRONTEND (React + Vite)

| Qué | Archivo | Qué controla |
|---|---|---|
| **Dev server + proxy + build + cobertura** | [`frontend/vite.config.js`](frontend/vite.config.js) | En `npm run dev` levanta en **5173** y hace **proxy de `/api` → `http://localhost:8080`** (el BFF). También la config de test/cobertura. |
| **Dependencias + scripts** | [`frontend/package.json`](frontend/package.json) | `react`, `vite`, `vitest`; scripts `dev`, `build`, `test`, `coverage`. |
| **Punto de entrada** | [`frontend/src/main.jsx`](frontend/src/main.jsx) | Monta React en `#root`. |
| **Enrutado de vistas** | [`frontend/src/App.jsx`](frontend/src/App.jsx) | Cambia entre Home/Login/Ranking/Colección/Juego; guarda nombre y token en `localStorage`. |
| **Cliente de red** | [`frontend/src/api.js`](frontend/src/api.js) | TODAS las llamadas al BFF (`/api/...`). |

---

## 8. ⚙️ Configuración del JUEGO (balance / jugabilidad) — lo importante

Todo el **balance** vive en `frontend/src/engine/config/`. **Aquí se afina el juego.**

### 8.1 Reglas de partida, arena, torres, IA → [`frontend/src/engine/config/settings.js`](frontend/src/engine/config/settings.js)

| Bloque | Qué controla | Valores actuales |
|---|---|---|
| **`ARENA`** | Geometría del campo | ríos, puentes en `x = 0.28 / 0.72`, márgenes |
| **`TOWER`** | Vida/daño/alcance de torres | corona: `hp 300, dmg 35, range 0.17` · rey: `hp 600, dmg 45` |
| **`RULES`** | Economía y tiempo | `matchDuration 180s`, `elixirMax 10`, `elixirStart 5`, doble elixir a los `120s`, triple a los `60s`, `unitSpeedScale 0.065`, zona de despliegue `y > 0.5` |
| **`SANITY`** | Mecánica de "cordura" | `max 100`, drenaje por enemigo `0.6/s`, regen `2/s`, susto `-18` |
| **`DIFFICULTY`** | Comportamiento de la IA | FÁCIL / NORMAL / DIFÍCIL: cada cuánto actúa, si usa **hechizos/edificios** y el tamaño de grupo (`clusterMin`) para reaccionar |

### 8.2 Las cartas (tropas, hechizos, edificios) → [`frontend/src/engine/config/cards.js`](frontend/src/engine/config/cards.js)
- Las **17 cartas** con su `cost, hp, dmg, spd, range, atkSpd, flying, isSpell, attacks…`.
- `DEFAULT_DECK = [0,3,5,6,11,12,13,15]` (el mazo inicial) y `DECK_SIZE = 8`.
- **Aquí se añaden/editan cartas o se cambia el balance de cada una.**

### 8.3 Progresión (cliente) → [`frontend/src/engine/config/progression.js`](frontend/src/engine/config/progression.js)
- `STEP_REQ` (cartas para subir de nivel), `UPGRADE_GOLD` (coste en oro), `MAX_LEVEL 7`, `levelMultiplier` (+10% HP/daño por nivel).
- `CHESTS` (madera/plata/oro y su botín), `CHEST_CAP 4`, `LEAGUES` (7 ligas por trofeos), `trophyDelta`, `goldForResult`.

> ⚠️ **Ojo — hay DOS copias de las reglas de progresión** (a propósito, cada microservicio es autónomo):
> - **Cliente** (previsualización/UI y niveles en la partida): `frontend/src/engine/config/progression.js`.
> - **Servidor (autoridad real)**: `services/progression-service/src/config/progression.js`.
> Si cambias el balance de progresión, cámbialo en **ambos** para que coincidan.

### 8.4 El motor del juego (no es "config", pero por si lo buscas)
`frontend/src/engine/` — reutilizado del monolito, desacoplado del DOM:
- `controller.js` → arranca/detiene la partida, entrada del jugador, emite HUD a React.
- `core/state.js` (estado), `core/loop.js` (bucle rAF).
- `systems/` → `combat.js`, `combatCore.js`, `ai.js`, `economy.js`, `sanity.js`.
- `render/renderer.js` (dibujo en canvas), `audio/audio.js` (sonido).

---

## 9. Resumen: "quiero cambiar X, ¿dónde?"

| Quiero cambiar… | Archivo |
|---|---|
| Puertos / credenciales / levantar el sistema | `docker-compose.yml` |
| Tablas o el procedimiento almacenado | `db/init.sql` |
| Conexión a BD del servicio Java | `services/game-service/src/main/resources/application.yml` |
| Conexión a BD del servicio Node | `services/progression-service/src/index.js` |
| A dónde apunta el BFF / puerto del BFF | `bff/src/config.js` |
| Cómo agrega el BFF los servicios | `bff/src/api/gateway.js` |
| Proxy del frontend en modo dev | `frontend/vite.config.js` |
| **Balance del juego (elixir, tiempo, torres, IA)** | `frontend/src/engine/config/settings.js` |
| **Las cartas y el mazo inicial** | `frontend/src/engine/config/cards.js` |
| **Cofres, niveles, ligas, oro** | `frontend/src/engine/config/progression.js` **y** `services/progression-service/src/config/progression.js` |
| Fórmula de puntuación (ranking) | `services/game-service/src/main/java/com/penumbra/game/service/DefaultScoreCalculator.java` |

---

## 10. Comandos útiles

```bash
# Levantar todo (desde penumbra/)
docker compose up --build           # construye y arranca; abrir http://localhost:8080
docker compose up -d                # si ya está construido (rápido)
docker compose ps                   # estado de los contenedores
docker compose logs -f game-service # ver logs de un servicio
docker compose down                 # parar
docker compose down -v              # parar y BORRAR datos (resetea la BD)

# Frontend en modo desarrollo (recarga en caliente) -> http://localhost:5173
cd frontend && npm install && npm run dev

# Pruebas y cobertura
cd services/game-service && mvn verify         # Java (JUnit + JaCoCo)
cd services/progression-service && npm run coverage
cd bff && npm run coverage
cd frontend && npm run coverage
```

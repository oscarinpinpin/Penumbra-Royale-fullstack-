# 🎤 Guion de la presentación (PPT de 11 diapositivas)

**Integrantes:** Benjamín Araya · Óscar Báez · Sebastián Garrido
**Duración objetivo:** ~9–11 min + demo + preguntas.

**Reparto sugerido (equilibrado):**
- **Benjamín** → diapositivas 1–4 (intro, requisitos, descomposición, arquitectura)
- **Óscar** → diapositivas 5–7 (tecnologías, frontend, BFF/agregación)
- **Sebastián** → diapositivas 8–11 (persistencia, pruebas, patrones+demo, conclusión)

> Deja el stack ya levantado antes de empezar (`docker compose up --build`) para que la demo (diap. 10) sea instantánea.

---

## 1 · PORTADA · [⏱ 30 s] — Benjamín
> «Buenas [días/tardes]. Somos Benjamín Araya, Óscar Báez y Sebastián Garrido, y presentamos
> **Penumbra Royale**: un juego RTS de horror que **reingenierizamos hacia una arquitectura de
> microservicios**. El stack combina **React** en el frontend, un **BFF** en Node, y **dos
> microservicios** en lenguajes distintos —**Java con Spring Boot** y **Node**— sobre **PostgreSQL**.
> Yo arranco con el contexto y la arquitectura, luego Óscar entra en las tecnologías y Sebastián
> cierra con pruebas y demo.»

---

## 2 · REQUISITOS · [⏱ 45 s] · (Rúbrica: contexto) — Benjamín
> «El encargo pedía cuatro cosas: **primero**, microservicios con **un BFF y dos microservicios**;
> **segundo**, un **frontend con framework moderno** y backend en **distintos lenguajes**;
> **tercero**, integración por **API REST** con persistencia vía **JPA o procedimientos
> almacenados**; y **cuarto**, **pruebas unitarias con al menos 60% de cobertura** aplicando
> **patrones de diseño**. En las próximas diapositivas mostramos cómo cumplimos cada uno.»

---

## 3 · DESCOMPOSICIÓN POR DOMINIO · [⏱ 75 s] · (Rúbrica: **punto 5**) — Benjamín
> «Para diseñar la arquitectura aplicamos **descomposición por dominio** —Domain-Driven
> Decomposition—: partimos el sistema por **contextos acotados**, cada uno con sus datos y su
> ciclo de vida.»
>
> «El **game-service** cubre **identidad y resultados competitivos**: cuentas y ranking. Como
> necesita **integridad fuerte y transacciones**, lo hicimos en **Java con Spring Boot y JPA**.»
>
> «El **progression-service** cubre la **economía del jugador**: oro, cofres, colección y ligas.
> Es estado que cambia mucho, así que va en **Node con Express**, más ágil.»
>
> «Y el **BFF** es el **punto único de entrada**: **agrega** las respuestas de ambos servicios en
> una sola llamada para el frontend.»
>
> *(Este punto vale 15%: enfatiza el “por qué”, no solo el “qué”.)*

---

## 4 · ARQUITECTURA DEL SISTEMA · [⏱ 60 s] · (Rúbrica: puntos 1 y 7) — Benjamín
> «Esta es la arquitectura en **cuatro capas**. El **navegador** ejecuta el SPA de React y **solo
> habla con el BFF**. El **BFF**, en el puerto 8080, **enruta** las solicitudes a los microservicios
> por su nombre de red. El **game-service** en Java corre en el 8081 y el **progression-service** en
> Node en el 8082. Un detalle clave: **cada servicio tiene su propio esquema en PostgreSQL**, lo que
> garantiza **aislamiento total de datos**. Con esto le paso la palabra a Óscar.»

---

## 5 · LENGUAJES Y TECNOLOGÍAS · [⏱ 60 s] · (Rúbrica: **punto 6**) — Óscar
> «Gracias. Repaso el stack: en el **frontend**, **React 18 con Vite** —el SPA con menú, ranking,
> colección y el motor del juego en un canvas—. El **BFF** en **Node y Express** sirve ese SPA y
> **agrega/enruta** hacia los microservicios. El **game-service** en **Java 21, Spring Boot y JPA**
> gestiona cuentas, ranking y los **procedimientos almacenados**. El **progression-service** en
> **Node, Express y el driver pg** lleva la economía del jugador. Todo persiste en **PostgreSQL 16**,
> con **un esquema por servicio**, y se **orquesta con Docker Compose**. La integración entre capas
> es **REST con JSON**.»

---

## 6 · FRONTEND REACT Y MOTOR DE JUEGO · [⏱ 60 s] · (Rúbrica: puntos 2 y 6) — Óscar
> «El frontend son **componentes React**: Home, Login, Ranking y Collection para la navegación y el
> estado con hooks; y **Game.jsx**, que **monta el motor en un canvas** y gestiona el HUD mediante
> callbacks. Todo pasa por un **cliente API único**, `api.js`, cuya **única dependencia es el BFF**.»
>
> «Lo interesante es la **reutilización del motor**: la lógica pura del juego —combate, IA y
> render— vive en `src/engine`, **desacoplada del DOM**. React posee el ciclo de vida y el motor
> solo dibuja y emite eventos. Así **reaprovechamos** todo el juego dentro de la arquitectura nueva.»

---

## 7 · BFF: AGREGACIÓN EN TIEMPO REAL · [⏱ 70 s] · (Rúbrica: **punto 7**) — Óscar
> «Aquí está el patrón estrella del BFF: la **agregación**. Cuando el jugador termina una partida,
> el frontend hace **una sola llamada**, `POST /api/scores`. El BFF la **reparte**: primero reenvía
> al **game-service**, que persiste la puntuación y calcula el ranking; luego reenvía al
> **progression-service**, que asigna oro, trofeos y cofre; y finalmente **combina** ambas respuestas
> en un solo JSON. El frontend **desconoce la topología interna**.»
>
> «Lo verificamos en vivo: una llamada devolvió **score 2155 y rank 1** más la recompensa —**25 de
> oro, 30 trofeos y un cofre de oro**—. Y como el BFF actúa de **fachada (API Gateway)**, si mañana
> añadimos servicios, **el frontend no cambia**. Con esto le paso a Sebastián.»

---

## 8 · JAVA + JPA Y NODE: PERSISTENCIA · [⏱ 75 s] · (Rúbrica: **punto 3**) — Sebastián
> «Gracias. El requisito de persistencia lo cumplimos por **dos vías**. En el **game-service**, con
> **Java**, seguimos capas **Controller → Service → Repository → base de datos**; usamos **JPA con
> Spring Data**, un **procedimiento almacenado** real, `fn_rank_of`, en PostgreSQL, y patrones como
> **Strategy** —el `ScoreCalculator` intercambiable— y **Factory** —el `ScoreFactory` que valida y
> crea las entidades—. Importante: **la puntuación se calcula en el servidor**, nunca en el cliente,
> por anti-trampa y coherencia del ranking.»
>
> «En el **progression-service**, con **Node**, misma idea en capas **Routes → Service → Repository**
> sobre pg, con un **Factory** para el botín de los cofres y **RNG inyectable**, y el **pool de
> PostgreSQL inyectado por dependencias**. En el código ven `awardMatch`, que suma oro, ajusta
> trofeos y encola un cofre según el resultado.»

---

## 9 · PRUEBAS Y COBERTURA ≥60% · [⏱ 60 s] · (Rúbrica: **punto 8**) — Sebastián
> «Sobre pruebas: **42 pruebas unitarias** en total, con cobertura por encima del 60% en **cada**
> componente —**88,6%** en el game-service, **96,2%** en progresión, **84,2%** en el BFF y **82,3%**
> en el frontend—. Un punto de diseño importante: las pruebas **no dependen de una base de datos
> real**; el game-service usa **H2** y el de progresión usa **pg-mem**, un Postgres emulado, gracias
> a la **inyección de dependencias**. Además, **JaCoCo hace fallar el build** si la cobertura baja
> del 60%, así que la calidad la **garantiza el propio pipeline** en cada entrega.»

---

## 10 · PATRONES Y DEMO · [⏱ 2–3 min] · (Rúbrica: puntos 7 y 8) — Sebastián
Primero la diapositiva (~30 s):
> «Resumen: aplicamos **BFF/Gateway, Repository, DTO, Strategy, Factory e inyección de
> dependencias**, que dan **bajo acoplamiento y alta cohesión**. En números: **3 microservicios**
> contando el BFF, **42 pruebas** con **más del 82% de cobertura**, y **2 lenguajes**. Y escala
> porque **cada servicio se replica por separado**, con **esquemas aislados** y **contenedores
> stateless**: podemos añadir servicios **sin tocar el frontend**.»

Luego la **demo en vivo** (narra mientras ejecutas):
1. Muestra los contenedores arriba (`docker compose ps`) o levanta con `docker compose up --build`.
2. Abre **http://localhost:8080** → **Home de React**.
3. Pulsa **JUGAR** y despliega un par de cartas: «el motor completo corre **dentro** de React».
4. Abre **Ranking**: «la partida se registró vía el BFF en el game-service con JPA».
5. Abre **Colección**: «aquí están el oro, los trofeos, la liga y el cofre del progression-service».
6. En terminal: `curl "http://localhost:8081/scores/rank-sp?score=100"` → «el **procedimiento
   almacenado** respondiendo desde PostgreSQL».
7. (Opcional) `curl -X POST http://localhost:8080/api/scores -H "Content-Type: application/json" -d
   '{"player":"Demo","difficulty":1,"result":"win","crownsFor":2}'` → «una sola respuesta trae el
   `score`+`rank` **y** el `reward`: la **agregación del BFF**».

> **Plan B (sin red/Docker):** `mvn verify` en game-service y `npm run coverage` en un servicio Node
> muestran pruebas y cobertura en pantalla.

---

## 11 · CONCLUSIÓN · [⏱ 40 s] — Sebastián (o cierre coral)
> «Para cerrar: **Penumbra Royale pasó de monolito a una arquitectura de microservicios completa y
> funcional** —BFF + dos microservicios políglotas, React, REST, JPA con procedimiento almacenado y
> patrones de diseño—, con **42 pruebas sobre el 82% de cobertura** y todo **orquestado con Docker y
> verificado de punta a punta**. El resultado es un sistema **desacoplado, probado y escalable**, que
> **responde por completo al encargo del cliente**. Muchas gracias; quedamos atentos a sus
> preguntas.»

---

## 🙋 Preguntas probables del jurado (repártanse las respuestas)
- **¿Por qué un esquema por servicio y no una base por servicio?** → «Es la versión pragmática de
  *database-per-service*: mantiene el **aislamiento lógico** con una sola instancia; pasar a bases
  físicas separadas es cambiar la URL de conexión.»
- **¿Cómo se comunican los servicios?** → «Síncrono por **REST/HTTP** a través del BFF. Para eventos
  asíncronos se podría añadir una cola (RabbitMQ/Kafka), pero el encargo no lo requería.»
- **¿Seguridad de contraseñas?** → «Hash **PBKDF2** con sal por usuario y comparación en tiempo
  constante; el nombre del ranking se **verifica por token** para evitar suplantación.»
- **¿Por qué Java en uno y Node en otro?** → «El encargo pedía **distintos lenguajes**, y encaja con
  los dominios: Java/JPA para integridad transaccional, Node para estado ágil.»
- **¿Cómo garantizan el 60%?** → «**JaCoCo** rompe el build por debajo del umbral; en Node, Vitest
  con *thresholds* de cobertura.»
- **¿Escala de verdad?** → «Cada contenedor es **stateless** y replicable; el BFF permite añadir o
  quitar servicios sin tocar el cliente.»
- **¿Y el monolito?** → «Fue **nuestra primera versión** del juego; la reestructuramos a
  microservicios reutilizando su motor. Ese contraste justifica la arquitectura.»

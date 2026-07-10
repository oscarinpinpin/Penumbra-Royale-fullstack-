# 🎤 Guion de la presentación — Penumbra Royale (microservicios)

**Duración objetivo:** 10–12 min de exposición + demo + preguntas.
**Cómo usar la presentación:** abre `presentacion.html` en el navegador → `F11` para pantalla
completa → navega con `→` / `←` (o clic derecho/izquierdo de la pantalla). Para PDF: `Ctrl+P`.

> Consejo: ten el stack ya levantado antes de empezar (`docker compose up --build`) para que la
> demo sea instantánea. Si no hay red/Docker, usa el “Plan B” (tests) de la diapositiva 13.

Cada bloque indica **[⏱ tiempo]** y **(Rúbrica: punto N)**.

---

## Diapositiva 1 — Portada · [⏱ 20 s]
> «Buenas [días/tardes]. Les presento **Penumbra Royale**, un juego RTS de horror que
> **reingenierié desde un monolito hacia una arquitectura de microservicios**. La solución usa
> **React** en el frontend, un **BFF** en Node, y **dos microservicios** en lenguajes distintos
> —**Java con Spring Boot** y **Node**— sobre **PostgreSQL**, todo orquestado con Docker.»

*(Cambia `[Tu nombre]` y `[Asignatura]` en la portada.)*

---

## Diapositiva 2 — El encargo · [⏱ 45 s] · (Rúbrica: contexto)
> «El cliente pidió cuatro cosas a nivel técnico: **primero**, microservicios con un **BFF** y
> **dos microservicios**; **segundo**, un **frontend con framework moderno** y backend en
> **distintos lenguajes**; **tercero**, integración por **API REST** con persistencia vía **JPA
> o procedimientos almacenados**; y **cuarto**, **pruebas unitarias con al menos 60% de cobertura**
> aplicando **patrones de diseño**.»
>
> «El producto es un juego tipo Clash Royale con cuentas, ranking y progresión. La lógica del juego
> ya existía como monolito; **el reto fue reestructurarla** en un sistema distribuido que cumpliera
> el encargo.»

---

## Diapositiva 3 — Técnica de ideación · [⏱ 75 s] · (Rúbrica: **punto 5**)
> «Para diseñar la arquitectura apliqué **descomposición por dominio** —Domain-Driven
> Decomposition—: identifiqué **contextos acotados** con datos y ciclos de vida propios, y cada uno
> se volvió un microservicio.»
>
> «El primero, **game-service**, cubre **identidad y resultados competitivos**: cuentas y ranking.
> Tiene reglas de integridad fuertes y consultas agregadas, así que lo implementé en **Java con
> Spring Boot y JPA**, por su tipado fuerte y transacciones.»
>
> «El segundo, **progression-service**, cubre la **economía del jugador**: oro, cofres, niveles de
> carta y ligas. Es estado que cambia mucho por jugador, ideal para **Node y Express**, más ágil.»
>
> «Y **¿por qué un BFF?** Porque el frontend necesita **una sola API cohesionada** y no debe
> conocer la topología interna. El BFF **agrega**: por ejemplo, “registrar partida” implica
> **persistir en game-service y premiar en progression-service**, pero para el frontend es
> **una única llamada**.»

*(Este es un punto de 15%: enfatiza el "por qué", no solo el "qué".)*

---

## Diapositiva 4 — Arquitectura · [⏱ 60 s] · (Rúbrica: puntos 1 y 7)
> «Este es el diagrama. El **navegador** ejecuta el SPA de React y **solo habla con el BFF**. El
> **BFF** sirve el propio SPA y **enruta o agrega** hacia los dos microservicios por REST. El
> **game-service** en Java persiste con **JPA** e incluye un **procedimiento almacenado**. El
> **progression-service** en Node gestiona la economía. Ambos comparten una instancia de
> **PostgreSQL** pero con **un esquema por servicio**, para mantener el aislamiento de datos.»

---

## Diapositiva 5 — Lenguajes y tecnologías · [⏱ 60 s] · (Rúbrica: **punto 6**)
> «Repasando el stack de arriba abajo: **React 18 con Vite** en el frontend; **Node con Express**
> en el BFF; **Java 21 con Spring Boot y JPA** en el primer microservicio; **Node con Express y el
> driver pg** en el segundo; **PostgreSQL 16** como base de datos; y **Docker Compose** para
> orquestar todo con un solo comando.»
>
> «La **integración** es HTTP/REST con JSON en cada frontera: el navegador con el BFF, el BFF con
> los microservicios por su nombre de red, y los microservicios con PostgreSQL.»

---

## Diapositiva 6 — Frontend React · [⏱ 60 s] · (Rúbrica: puntos 2 y 6)
> «El frontend son **componentes React**: Home, Login, Ranking, Collection y Game, con estado por
> hooks y un **cliente API único** hacia el BFF.»
>
> «Un detalle clave: **reutilicé el motor del juego**. La lógica pura —combate, IA, render— vive en
> `src/engine`, y un **controlador** la dirige **sin acoplarse al DOM**. Como ven en el código,
> React monta el `<canvas>`, arranca el motor, recibe el HUD por callback y, al terminar, envía el
> resultado al BFF. React posee el ciclo de vida; el motor solo dibuja.»

---

## Diapositiva 7 — BFF y agregación · [⏱ 70 s] · (Rúbrica: **punto 7**)
> «Aquí está el **patrón estrella del BFF: la agregación**. Cuando el frontend registra una partida
> con una sola llamada, el BFF **reparte el trabajo**: primero llama al **game-service** para
> persistir la partida y calcular el ranking; toma el **nombre verificado** que devuelve; luego
> llama al **progression-service** para otorgar oro, trofeos y cofre; y **combina** ambas respuestas
> en una sola. El frontend **no sabe** que detrás hay dos servicios.»
>
> «Esto lo verifiqué en vivo: una llamada devolvió **score 2155 y rank 1** del game-service **más**
> la recompensa —25 de oro, 30 trofeos y un cofre de oro— del progression-service.»

---

## Diapositiva 8 — Java: JPA + procedimiento almacenado · [⏱ 70 s] · (Rúbrica: **punto 3**)
> «El microservicio Java cumple el requisito de persistencia por **dos vías**. Con **JPA**, mediante
> repositorios de Spring Data —aquí un método derivado para el ranking—; y con un **procedimiento
> almacenado** real en PostgreSQL, la función `fn_rank_of`, que calcula la posición en el ranking
> dentro de la base de datos.»
>
> «La organización sigue **Controller → Service → Repository**, con **DTOs** en las fronteras, un
> **Strategy** para la fórmula de puntuación, un **Factory** que valida y crea la entidad, e
> **inyección de dependencias** por constructor. Importante: la puntuación se calcula **en el
> servidor**, nunca se confía en el cliente.»

---

## Diapositiva 9 — Node: progresión · [⏱ 45 s] · (Rúbrica: puntos 1 y 6)
> «El microservicio de progresión gestiona oro, trofeos, cofres, niveles de carta y ligas. Misma
> arquitectura en capas: **rutas → servicio → repositorio** sobre pg. Aplica un **Factory** para el
> botín de los cofres, con un generador aleatorio **inyectable** que permite testear de forma
> determinista, e **inyección del pool** de PostgreSQL. En el código ven cómo `awardMatch` suma oro,
> ajusta trofeos y encola un cofre según el resultado.»

---

## Diapositiva 10 — Integración y escalabilidad · [⏱ 60 s] · (Rúbrica: **punto 7**)
> «Sigamos un flujo completo: el jugador termina la partida en React; React llama a `/api/scores`
> del BFF; el BFF persiste en game-service con JPA y premia en progression-service; combina y
> responde; y React refresca el HUD y la colección.»
>
> «**¿Por qué escala?** Porque cada servicio se **despliega y escala por separado** —puedo replicar
> solo el que reciba más carga—; hay **base de datos por servicio**, sin acoplamiento; el **BFF
> desacopla** al frontend, así puedo añadir servicios sin tocar el cliente; y los contenedores son
> **stateless**. Todo se levanta con `docker compose up`.»

---

## Diapositiva 11 — Pruebas y cobertura · [⏱ 60 s] · (Rúbrica: **punto 8**)
> «Sobre pruebas: **42 pruebas unitarias** en total, con cobertura por encima del 60% en **cada**
> componente: **88.6%** en el servicio Java, **96.2%** en progresión, **84%** en el BFF y **82%** en
> el frontend.»
>
> «Un punto de diseño importante: las pruebas **no dependen de una base de datos real**. El servicio
> Java usa **H2** en memoria y el de progresión usa **pg-mem**, un PostgreSQL en memoria, gracias a
> la inyección de dependencias. Además, **JaCoCo hace fallar el build** si la cobertura baja del
> 60%, así que la calidad la **garantiza el propio pipeline**.»

---

## Diapositiva 12 — Patrones de diseño · [⏱ 55 s] · (Rúbrica: **punto 8**)
> «Estos son los patrones aplicados y, sobre todo, **qué mejoran**: el **BFF/API Gateway** desacopla
> frontend y servicios; el **Repository** aísla el acceso a datos y lo hace testeable; los **DTO**
> dan contratos claros; el **Service Layer** centraliza la lógica; el **Strategy** permite cambiar
> la fórmula de puntuación sin tocar el resto; el **Factory** crea objetos validados con
> aleatoriedad inyectable; y la **inyección de dependencias** es la que permite probar con H2 y
> pg-mem. En conjunto: **bajo acoplamiento, alta cohesión y mantenibilidad**.»

---

## Diapositiva 13 — Demo en vivo · [⏱ 2–3 min] · (Rúbrica: **punto 7**)
Pasos a ejecutar mientras narras:
1. **Muestra** que los contenedores están arriba (`docker compose ps`) o levántalos.
2. Abre **http://localhost:8080** → aparece el **Home de React**.
3. Pulsa **JUGAR**, despliega un par de cartas: «el motor completo corre **dentro** de React».
4. Al terminar (o desde el menú), abre **Ranking**: «la partida se registró vía el BFF en el
   game-service con JPA».
5. Abre **Colección**: «aquí están el oro, los trofeos, la liga y el cofre que otorgó el
   progression-service».
6. En una terminal: `curl "http://localhost:8081/scores/rank-sp?score=100"` → «el **procedimiento
   almacenado** respondiendo desde PostgreSQL».
7. (Opcional) `curl -X POST http://localhost:8080/api/scores -H "Content-Type: application/json" -d
   '{"player":"Demo","difficulty":1,"result":"win","crownsFor":2}'` → «vean cómo **una sola
   respuesta** trae el `score`+`rank` (game-service) **y** el `reward` (progression-service): eso es
   la **agregación del BFF**».

> **Plan B (sin red/Docker):** ejecuta `mvn verify` en game-service (JUnit + JaCoCo) y
> `npm run coverage` en un servicio Node para mostrar pruebas y cobertura en pantalla.

---

## Diapositiva 14 — Conclusiones · [⏱ 40 s] · (Rúbrica: cierre)
> «En resumen: **tres microservicios** contando el BFF, **cuatro tecnologías en dos lenguajes**,
> **42 pruebas** con cobertura sobre el 82% en cada capa. Una **descomposición por dominio
> justificada**, integración **REST** con **JPA y procedimiento almacenado**, **patrones** que
> elevan la calidad, y todo **orquestado con Docker y verificado de punta a punta**. Muchas gracias,
> quedo atento a sus preguntas.»

---

## 🙋 Posibles preguntas del jurado (prepara respuestas)

- **¿Por qué schema-per-service y no base por servicio?** «Es la versión pragmática del principio
  *database-per-service*: mantiene el **aislamiento lógico** de datos con una sola instancia; migrar
  a bases físicas separadas es trivial cambiando la URL de conexión.»
- **¿Cómo se comunican los servicios?** «Síncrono por **REST/HTTP** a través del BFF. Para eventos
  asíncronos se podría añadir una cola (RabbitMQ/Kafka), pero el encargo no lo requería.»
- **¿Y la seguridad de contraseñas?** «Hash con **PBKDF2** y sal por usuario, comparación en tiempo
  constante; el nombre del ranking se **verifica por token** para evitar suplantación.»
- **¿Por qué Java para uno y Node para otro?** «El encargo pedía **distintos lenguajes**; además
  encaja con los dominios: Java/JPA para integridad transaccional, Node para estado ágil.»
- **¿Cómo garantizan el 60%?** «**JaCoCo** rompe el build por debajo del umbral; en Node, Vitest
  con *thresholds* de cobertura.»
- **¿Escala real?** «Cada contenedor es **stateless** y replicable; el BFF permite añadir/quitar
  servicios sin tocar el cliente.»

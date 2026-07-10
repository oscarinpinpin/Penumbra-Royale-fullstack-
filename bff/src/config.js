// Configuración del BFF: puerto propio y URLs de los microservicios (env en Docker).
export function loadConfig() {
  return {
    port: Number(process.env.PORT) || 8080,
    gameBase: process.env.GAME_URL || 'http://localhost:8081',
    progressionBase: process.env.PROGRESSION_URL || 'http://localhost:8082',
    staticDir: process.env.STATIC_DIR || null,
  };
}

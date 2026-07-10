// ============================================================================
//  Bucle de juego reutilizable basado en requestAnimationFrame.
//  Mide el tiempo de update y de render por separado y lo entrega a onFrame,
//  que es lo que alimenta el panel de metricas.
//  Mejora respecto al original: cuando se detiene, CANCELA el rAF (el original
//  seguia pidiendo frames en vacio indefinidamente).
// ============================================================================

/**
 * @param {Object} cfg
 * @param {(dt:number)=>void} cfg.update   logica; recibe delta en segundos
 * @param {()=>void} cfg.render            dibujo
 * @param {(m:{dt:number,updateMs:number,renderMs:number,ts:number})=>void} [cfg.onFrame]
 * @param {number} [cfg.maxDt]             delta maximo (clamp ante pestanas en 2o plano)
 */
export function createLoop({ update, render, onFrame, maxDt = 0.1 }) {
  let raf = 0;
  let last = 0;
  let running = false;

  function frame(ts) {
    if (!running) return;
    const dt = Math.min((ts - last) / 1000, maxDt);
    last = ts;

    const t0 = performance.now();
    update(dt);
    const t1 = performance.now();
    render();
    const t2 = performance.now();

    onFrame?.({ dt, updateMs: t1 - t0, renderMs: t2 - t1, ts });
    raf = requestAnimationFrame(frame);
  }

  return {
    start() {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
    get running() { return running; },
  };
}

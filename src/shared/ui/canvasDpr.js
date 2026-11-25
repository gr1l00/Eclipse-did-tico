let roundRectChecked = false;

export function ensureRoundRectPolyfill() {
  if (roundRectChecked || typeof CanvasRenderingContext2D === 'undefined') return;
  roundRectChecked = true;
  if (typeof CanvasRenderingContext2D.prototype.roundRect === 'function') return;

  CanvasRenderingContext2D.prototype.roundRect = function roundRect(x, y, w, h, radii = 0) {
    const arr = Array.isArray(radii) ? radii : [radii];
    const [tl, tr, br, bl] =
      arr.length === 1
        ? [arr[0], arr[0], arr[0], arr[0]]
        : arr.length === 2
          ? [arr[0], arr[1], arr[0], arr[1]]
          : arr.length === 3
            ? [arr[0], arr[1], arr[2], arr[1]]
            : [arr[0] ?? 0, arr[1] ?? 0, arr[2] ?? 0, arr[3] ?? 0];
    const maxR = Math.min(Math.abs(w) / 2, Math.abs(h) / 2);
    const rTL = Math.min(Math.max(0, Number(tl) || 0), maxR);
    const rTR = Math.min(Math.max(0, Number(tr) || 0), maxR);
    const rBR = Math.min(Math.max(0, Number(br) || 0), maxR);
    const rBL = Math.min(Math.max(0, Number(bl) || 0), maxR);

    this.moveTo(x + rTL, y);
    this.lineTo(x + w - rTR, y);
    if (rTR > 0) this.quadraticCurveTo(x + w, y, x + w, y + rTR);
    this.lineTo(x + w, y + h - rBR);
    if (rBR > 0) this.quadraticCurveTo(x + w, y + h, x + w - rBR, y + h);
    this.lineTo(x + rBL, y + h);
    if (rBL > 0) this.quadraticCurveTo(x, y + h, x, y + h - rBL);
    this.lineTo(x, y + rTL);
    if (rTL > 0) this.quadraticCurveTo(x, y, x + rTL, y);
    this.closePath();
  };
}

/**
 * Calcula a escala interna de um canvas 2D com largura lógica fixa com base no
 * tamanho exibido em CSS e no devicePixelRatio, limitada ao teto `maxScale`.
 */
export function getCanvasScale(canvas, logicalW, { minScale = 1, maxScale = 2 } = {}) {
  ensureRoundRectPolyfill();
  const dpr = window.devicePixelRatio || 1;
  const cssW = canvas?.clientWidth || canvas?.getBoundingClientRect?.().width || 0;
  const displayRatio = cssW > 0 && logicalW > 0 ? (cssW / logicalW) * dpr : dpr;
  return Math.min(Math.max(displayRatio, dpr, minScale), maxScale);
}

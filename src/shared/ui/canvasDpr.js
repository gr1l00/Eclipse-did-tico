import { getQualityProfile, isLightMode } from './performanceTier.js';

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
 * tamanho exibido em CSS, no devicePixelRatio e no modo de desempenho atual.
 * Em modo leve, o teto efetivo é sempre 1; em modo completo, `minScale` é limitado
 * a `Math.max(1, dpr)` para evitar superamostragem em monitores 1x.
 */
export function getCanvasScale(canvas, logicalW, { minScale = 1, maxScale } = {}) {
  ensureRoundRectPolyfill();
  const profile = getQualityProfile();
  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  const requestedMax = typeof maxScale === 'number' && Number.isFinite(maxScale) && maxScale > 0
    ? maxScale
    : profile.canvasMaxScale;
  const effectiveMax = isLightMode()
    ? Math.min(requestedMax, 1)
    : Math.min(requestedMax, profile.canvasMaxScale);

  const clampedMin = Math.min(Math.max(0, Number(minScale) || 1), Math.max(1, dpr), effectiveMax);
  const cssW = canvas?.clientWidth || canvas?.getBoundingClientRect?.().width || 0;
  const displayRatio = cssW > 0 && logicalW > 0 ? (cssW / logicalW) * dpr : dpr;
  return Math.min(Math.max(displayRatio, Math.min(dpr, effectiveMax), clampedMin), effectiveMax);
}

/**
 * Sincroniza a resolução interna de um canvas 2D com suas dimensões lógicas e aplica
 * `setTransform` no contexto 2D quando fornecido.
 *
 * @param {HTMLCanvasElement | null} canvas
 * @param {CanvasRenderingContext2D | null} ctx
 * @param {number} logicalW
 * @param {number} logicalH
 * @param {{ minScale?: number, maxScale?: number }} [options]
 * @returns {{ scale: number, width: number, height: number, changed: boolean }}
 */
export function syncCanvasResolution(canvas, ctx, logicalW, logicalH, options = {}) {
  if (!canvas || !(logicalW > 0) || !(logicalH > 0)) {
    return { scale: 1, width: 0, height: 0, changed: false };
  }

  const scale = getCanvasScale(canvas, logicalW, options);
  const width = Math.max(1, Math.round(logicalW * scale));
  const height = Math.max(1, Math.round(logicalH * scale));
  const changed = canvas.width !== width || canvas.height !== height;

  if (changed) {
    canvas.width = width;
    canvas.height = height;
  }

  if (ctx) {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = isLightMode() ? 'medium' : 'high';
  }

  return { scale, width, height, changed };
}

/**
 * Observa redimensionamentos de `target` com `ResizeObserver`, com fallback seguro
 * para o evento `resize` da janela em navegadores mais antigos.
 *
 * @param {Element | null} target
 * @param {(entries: ResizeObserverEntry[]) => void} callback
 * @returns {{ disconnect: () => void }}
 */
export function createSafeResizeObserver(target, callback) {
  if (!target || typeof callback !== 'function') {
    return { disconnect() {} };
  }

  if (typeof ResizeObserver === 'function') {
    try {
      const observer = new ResizeObserver((entries) => {
        callback(entries);
      });
      observer.observe(target);
      return {
        disconnect() {
          observer.disconnect();
        },
      };
    } catch {
      // Cai para o fallback via window.resize caso ResizeObserver falhe.
    }
  }

  const onResize = () => callback([]);
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', onResize);
  }
  return {
    disconnect() {
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', onResize);
      }
    },
  };
}

export function drawWrappedCenterText(ctx, text, cx, cy, maxWidth, lineHeight) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  const startY = cy - ((lines.length - 1) * lineHeight) / 2;
  for (let i = 0; i < lines.length; i += 1) {
    ctx.fillText(lines[i], cx, startY + i * lineHeight);
  }
}

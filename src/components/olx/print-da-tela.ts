'use client';

import { MAX_IMAGEM_RELATO } from '@/lib/olx/relatos';

/** Marca o que nunca entra no print (o assistente, a seleção). Os menus da página também não fecham ao tocar nele. */
export const SEM_PRINT = 'data-sem-print';

export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Print do que está na janela agora, montado pela própria página (sem pedir permissão ao navegador, sem
 * barra de compartilhamento). Pega só a parte visível, na posição de rolagem atual, e deixa de fora o que tem
 * `data-sem-print`.
 */
export async function printDaJanela(): Promise<{ canvas: HTMLCanvasElement; escala: number }> {
  const { domToCanvas } = await import('modern-screenshot');
  const escala = Math.min(2, window.devicePixelRatio || 1);
  const fundo = getComputedStyle(document.body).backgroundColor;
  const canvas = await domToCanvas(document.body, {
    width: window.innerWidth,
    height: window.innerHeight,
    scale: escala,
    backgroundColor: fundo && fundo !== 'rgba(0, 0, 0, 0)' ? fundo : getComputedStyle(document.documentElement).backgroundColor,
    style: { transform: `translate(${-window.scrollX}px, ${-window.scrollY}px)`, transformOrigin: '0 0', margin: '0' },
    filter: (n) => !(n instanceof Element && n.hasAttribute(SEM_PRINT)),
    timeout: 15_000,
  });
  return { canvas, escala };
}

/** Reduz para no máximo 1600 px de largura, em JPEG, até caber no limite do relato. */
export function reduzir(fonte: CanvasImageSource, x: number, y: number, largura: number, altura: number): string | null {
  for (const [max, qualidade] of [
    [1600, 0.85],
    [1280, 0.75],
    [1024, 0.65],
  ] as const) {
    const k = Math.min(1, max / largura);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(largura * k));
    c.height = Math.max(1, Math.round(altura * k));
    const g = c.getContext('2d');
    if (!g) return null;
    g.drawImage(fonte, x, y, largura, altura, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', qualidade);
    if (url.length <= MAX_IMAGEM_RELATO) return url;
  }
  return null;
}

/** Recorta a área marcada (em px da janela) do print inteiro. Sem área, vai a janela toda. */
export function recortar(print: { canvas: HTMLCanvasElement; escala: number }, area: Area | null): string | null {
  const { canvas, escala } = print;
  if (!area) return reduzir(canvas, 0, 0, canvas.width, canvas.height);
  const x = Math.max(0, Math.round(area.x * escala));
  const y = Math.max(0, Math.round(area.y * escala));
  const w = Math.min(canvas.width - x, Math.round(area.w * escala));
  const h = Math.min(canvas.height - y, Math.round(area.h * escala));
  return w > 0 && h > 0 ? reduzir(canvas, x, y, w, h) : null;
}

export function arquivoParaPrint(arquivo: File): Promise<string | null> {
  return new Promise((ok) => {
    const img = new Image();
    const url = URL.createObjectURL(arquivo);
    img.onload = () => {
      ok(reduzir(img, 0, 0, img.naturalWidth, img.naturalHeight));
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      ok(null);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

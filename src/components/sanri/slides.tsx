'use client';

/**
 * Peças dos slides do painel da Sanri, usadas pelo Fechamento 2026 e pelas
 * Metas 2027. Tudo é medido em `--u` (1% da largura do slide 16:9), então a
 * letra cresce com a tela. Teclas da apresentação: → / espaço / PageDown
 * avançam; ← / PageUp voltam; Home e End; F liga a tela cheia; Esc sai.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { num, type Linha } from '@/lib/sanri/fechamento-2026';

export const TINTA = '#14100d';
export const TINTA_1 = '#4a423a';
export const TINTA_2 = '#6e655b';
export const VERDE = '#3f5a4a';
export const VERDE_FUNDO = '#e4ebe5';
export const VERDE_CAPA = '#26382e';
export const CINZA = '#b3ab9e';
export const REGUA = '#e4e0d9';
export const AMBAR = '#7a5212';
export const AMBAR_FUNDO = '#f7efdc';

/** Tamanho em unidades de slide. */
export const u = (n: number): string => `calc(var(--u) * ${n})`;
export const fs = (n: number, altura = 1.15): CSSProperties => ({ fontSize: u(n), lineHeight: altura });
export const pct = (v: number | null, casas = 1) => `${num(v, casas)}%`;
export const acha = (lista: Linha[], inicio: string) => lista.find((l) => l.indicador.startsWith(inicio))!;

/* ---------- peças ---------- */

export function Quadro({ area, titulo, tom = 'claro', children }: { area: string; titulo: string; tom?: 'claro' | 'atencao'; children: ReactNode }) {
  const atencao = tom === 'atencao';
  return (
    <div className="flex h-full w-full flex-col" style={{ padding: `${u(4.2)} ${u(6)} ${u(4.8)}`, background: atencao ? AMBAR_FUNDO : '#ffffff' }}>
      <header className="flex flex-col" style={{ gap: u(0.8) }}>
        <span className="flex items-center font-bold uppercase" style={{ ...fs(1.7, 1), letterSpacing: '0.14em', color: atencao ? AMBAR : VERDE, gap: u(1) }}>
          <i aria-hidden style={{ width: u(2.6), height: u(0.45), background: 'currentColor', borderRadius: 99 }} />
          {area}
        </span>
        <h2 className="font-bold" style={{ ...fs(4.6, 1.08), letterSpacing: '-0.015em', color: TINTA }}>
          {titulo}
        </h2>
      </header>
      <div className="flex min-h-0 flex-1 flex-col justify-center" style={{ paddingTop: u(1.6) }}>
        {children}
      </div>
    </div>
  );
}

/** Etiqueta com a comparação: seta e poucas palavras. */
export function Selo({ children, tom = 'bom' }: { children: ReactNode; tom?: 'bom' | 'neutro' | 'atencao' }) {
  const [fundo, cor] = { bom: [VERDE_FUNDO, VERDE], neutro: ['#eeece7', TINTA_1], atencao: ['#f0dfb6', AMBAR] }[tom];
  return (
    <span
      className="inline-flex items-center whitespace-nowrap font-bold"
      style={{ ...fs(2.15, 1), background: fundo, color: cor, padding: `${u(0.85)} ${u(1.5)}`, borderRadius: 999, gap: u(0.7) }}
    >
      {children}
    </span>
  );
}

export type Coluna = { rotulo: string; valor: number; texto: string; cor?: string; forte?: boolean };

/**
 * Colunas por ano com o valor escrito em cima. `faixa` sombreia a meta;
 * `meta` risca uma linha. A coluna `forte` é a do ano que se quer mostrar.
 */
export function Colunas({
  legenda,
  itens,
  max,
  altura = 21,
  largura = 10.5,
  vao = 3.4,
  folga = 15,
  faixa,
  meta,
}: {
  legenda?: string;
  itens: Coluna[];
  max: number;
  altura?: number;
  largura?: number;
  vao?: number;
  folga?: number;
  faixa?: { de: number; ate: number; rotulo: string };
  meta?: { valor: number; rotulo: string };
}) {
  const y = (v: number) => u((v / max) * altura);
  const sobra = faixa || meta ? folga : 0;
  return (
    <figure className="flex shrink-0 flex-col" style={{ gap: u(1.1), width: u(itens.length * (largura + vao) + sobra) }}>
      {legenda && (
        <figcaption className="font-semibold" style={{ ...fs(2.05, 1.2), color: TINTA_1 }}>
          {legenda}
        </figcaption>
      )}
      <div
        className="relative flex items-end"
        style={{ height: u(altura + 5.8), gap: u(vao), paddingInline: u(vao / 2), borderBottom: `${u(0.22)} solid ${TINTA}` }}
      >
        {faixa && (
          <div
            className="absolute right-0 left-0 flex items-center justify-end"
            style={{
              bottom: y(faixa.de),
              height: y(faixa.ate - faixa.de),
              background: 'rgb(63 90 74 / 0.16)',
              borderTop: `${u(0.2)} dashed ${VERDE}`,
              borderBottom: `${u(0.2)} dashed ${VERDE}`,
              paddingRight: u(1),
            }}
          >
            <span className="font-bold" style={{ ...fs(1.9, 1), color: VERDE }}>
              {faixa.rotulo}
            </span>
          </div>
        )}
        {meta && (
          <div className="absolute right-0 left-0 flex justify-end" style={{ bottom: y(meta.valor), borderBottom: `${u(0.25)} dashed ${VERDE}` }}>
            <span className="font-bold" style={{ ...fs(1.9, 1), color: VERDE, padding: `0 ${u(0.6)} ${u(0.5)} 0` }}>
              {meta.rotulo}
            </span>
          </div>
        )}
        {itens.map((c) => (
          <div key={c.rotulo} className="relative z-[1] flex h-full flex-col items-center justify-end" style={{ width: u(largura) }}>
            <span className="font-bold whitespace-nowrap" style={{ ...fs(c.forte ? 4.2 : 3.1, 1), color: c.forte ? TINTA : TINTA_1, marginBottom: u(0.8) }}>
              {c.texto}
            </span>
            <div className="sl-cresce-y w-full" style={{ height: y(c.valor), background: c.cor ?? CINZA, borderRadius: `${u(0.6)} ${u(0.6)} 0 0` }} />
          </div>
        ))}
      </div>
      <div className="flex" style={{ gap: u(vao), paddingInline: u(vao / 2) }}>
        {itens.map((c) => (
          <span key={c.rotulo} className="text-center font-semibold" style={{ ...fs(2.4, 1), width: u(largura), color: c.forte ? TINTA : TINTA_1 }}>
            {c.rotulo}
          </span>
        ))}
      </div>
    </figure>
  );
}

/** Três anos de um indicador, com 2026 em destaque. */
export function porAno(l: Linha, texto: (v: number) => string, cor = VERDE): Coluna[] {
  return ([2024, 2025, 2026] as const)
    .filter((a) => l.valores[a] != null)
    .map((a) => ({ rotulo: String(a), valor: l.valores[a]!, texto: texto(l.valores[a]!), cor: a === 2026 ? cor : CINZA, forte: a === 2026 }));
}

export function Heroi({ valor, rotulo, selo, tamanho = 12, cor = TINTA }: { valor: string; rotulo: string; selo?: ReactNode; tamanho?: number; cor?: string }) {
  return (
    <div className="flex flex-col items-start" style={{ gap: u(1.3) }}>
      <span className="font-bold whitespace-nowrap" style={{ ...fs(tamanho, 0.95), letterSpacing: '-0.03em', color: cor }}>
        {valor}
      </span>
      <span className="font-semibold" style={{ ...fs(2.7, 1.2), color: TINTA }}>
        {rotulo}
      </span>
      {selo}
    </div>
  );
}

export function Certo({ tamanho = 5 }: { tamanho?: number }) {
  return (
    <span aria-hidden className="grid shrink-0 place-items-center" style={{ width: u(tamanho), height: u(tamanho), borderRadius: '50%', background: VERDE }}>
      <svg viewBox="0 0 24 24" style={{ width: '58%', height: '58%' }} fill="none" stroke="#ffffff" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  );
}

/** Barra deitada com o rótulo e o valor na linha de cima. */
export function BarraDeitada({ rotulo, texto, fracao, cor }: { rotulo: string; texto: string; fracao: number; cor: string }) {
  return (
    <div className="flex flex-col" style={{ gap: u(0.6) }}>
      <div className="flex items-baseline justify-between" style={{ gap: u(1) }}>
        <span className="font-semibold" style={{ ...fs(1.95, 1.1), color: TINTA_1 }}>
          {rotulo}
        </span>
        <span className="font-bold whitespace-nowrap" style={{ ...fs(3, 1), color: TINTA }}>
          {texto}
        </span>
      </div>
      <div style={{ height: u(2.6), background: 'rgb(20 16 13 / 0.07)', borderRadius: u(0.5) }}>
        <div className="sl-cresce-x h-full" style={{ width: `${fracao * 100}%`, background: cor, borderRadius: u(0.5) }} />
      </div>
    </div>
  );
}

export function Cartao({ titulo, conclusao, children }: { titulo: string; conclusao: string; children: ReactNode }) {
  return (
    <div className="flex flex-col justify-between" style={{ background: '#ffffff', borderRadius: u(1.4), padding: u(2.4), gap: u(2), minHeight: u(29) }}>
      <span className="font-bold uppercase" style={{ ...fs(1.6, 1.15), letterSpacing: '0.1em', color: AMBAR }}>
        {titulo}
      </span>
      {children}
      <span className="font-bold" style={{ ...fs(2.9, 1.1), color: TINTA }}>
        {conclusao}
      </span>
    </div>
  );
}

/* ---------- casca: tela cheia, teclado e controles ---------- */

export type Slide = { nome: string; corpo: ReactNode };

export function Apresentacao({ slides, rotulo, rodape, onFechar }: { slides: Slide[]; rotulo: string; rodape: string; onFechar: () => void }) {
  const total = slides.length;
  const [i, setI] = useState(0);
  const raiz = useRef<HTMLDivElement>(null);
  // Os botões e o cursor somem 2,5 s depois do último movimento do mouse,
  // para não cobrirem o rodapé do slide durante a apresentação.
  const [controles, setControles] = useState(true);
  const relogio = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mexeu = useCallback(() => {
    setControles(true);
    if (relogio.current) clearTimeout(relogio.current);
    relogio.current = setTimeout(() => setControles(false), 2500);
  }, []);
  useEffect(() => {
    relogio.current = setTimeout(() => setControles(false), 2500);
    return () => {
      if (relogio.current) clearTimeout(relogio.current);
    };
  }, []);

  const ir = useCallback((n: number) => setI(Math.min(total - 1, Math.max(0, n))), [total]);

  const alternarTelaCheia = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen?.();
    else void raiz.current?.requestFullscreen?.().catch(() => {});
  }, []);

  const sair = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen?.();
    onFechar();
  }, [onFechar]);

  useEffect(() => {
    raiz.current?.focus();
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const tecla = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) {
        e.preventDefault();
        setI((n) => Math.min(total - 1, n + 1));
      } else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) {
        e.preventDefault();
        setI((n) => Math.max(0, n - 1));
      } else if (e.key === 'Home') setI(0);
      else if (e.key === 'End') setI(total - 1);
      else if (e.key === 'f' || e.key === 'F') alternarTelaCheia();
      else if (e.key === 'Escape' && !document.fullscreenElement) onFechar();
    };
    window.addEventListener('keydown', tecla);
    return () => {
      window.removeEventListener('keydown', tecla);
      document.body.style.overflow = antes;
    };
  }, [total, alternarTelaCheia, onFechar]);

  const botao = 'rounded-pill border border-rule-strong bg-paper px-3 py-1.5 text-sm font-semibold text-ink hover:bg-paper-2';

  return (
    <div
      ref={raiz}
      role="dialog"
      aria-modal="true"
      aria-label={rotulo}
      tabIndex={-1}
      lang="pt-BR"
      onMouseMove={mexeu}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#1c1a17] outline-none"
      style={{ '--u': 'min(1vw, 1.7778vh)', cursor: controles ? undefined : 'none' } as CSSProperties}
    >
      <div
        className="relative overflow-hidden bg-paper font-sans shadow-card"
        style={{ width: u(100), height: u(56.25) }}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          ir(e.clientX - r.left < r.width / 3 ? i - 1 : i + 1);
        }}
      >
        <div key={i} aria-live="polite" className="sl-entra h-full w-full">
          {slides[i].corpo}
        </div>
        {i > 0 && (
          <>
            <div className="absolute bottom-0 left-0 transition-all" style={{ height: u(0.35), width: `${(i / (total - 1)) * 100}%`, background: VERDE }} />
            <span className="absolute font-semibold tabular-nums" style={{ ...fs(1.4, 1), right: u(2.2), bottom: u(1.6), color: TINTA_2 }}>
              {i + 1} / {total}
            </span>
            <span className="absolute font-semibold" style={{ ...fs(1.4, 1), left: u(6), bottom: u(1.6), color: TINTA_2 }}>
              {rodape}
            </span>
          </>
        )}
      </div>

      <div
        className={`fixed bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 transition-opacity duration-300 ${
          controles ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <button type="button" className={botao} onClick={() => ir(i - 1)} disabled={i === 0} aria-label="Slide anterior">
          ‹ Anterior
        </button>
        <button type="button" className={botao} onClick={() => ir(i + 1)} disabled={i === total - 1} aria-label="Próximo slide">
          Próximo ›
        </button>
        <button type="button" className={botao} onClick={alternarTelaCheia}>
          Tela cheia
        </button>
        <button type="button" className={botao} onClick={sair}>
          Sair
        </button>
      </div>
    </div>
  );
}

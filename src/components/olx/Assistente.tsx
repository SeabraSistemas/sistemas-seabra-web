'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, Bug, Camera, CircleCheck, CircleX, ImagePlus, Lightbulb, Loader2, Mail, MessageCircleQuestion, Mic, MicOff, RefreshCw, Send, Stethoscope, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { resumirDiagnostico, type Destino, type ItemDiagnostico } from '@/lib/olx/diagnostico';
import { naoLidos, type Recado } from '@/lib/olx/recados';
import { MAX_TEXTO_RELATO, type TipoRelato } from '@/lib/olx/relatos';
import { arquivoParaPrint, printDaJanela, recortar, SEM_PRINT, type Area } from '@/components/olx/print-da-tela';

const CAB = { 'Content-Type': 'application/json', 'x-olx': '1' };
const MARCA = { [SEM_PRINT]: '' };

const POR_TIPO: Record<TipoRelato, { rotulo: string; Icone: typeof Bug; exemplo: string; recebido: string }> = {
  bug: { rotulo: 'Bug', Icone: Bug, exemplo: 'O que aconteceu?', recebido: 'Recebi. Vou olhar e te dou retorno.' },
  melhoria: { rotulo: 'Melhoria', Icone: Lightbulb, exemplo: 'O que você quer melhorar?', recebido: 'Recebi a sua ideia. Vou avaliar e te dou retorno.' },
};

const quando = (ms: number) =>
  new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** Os recados que recebi do Felipe, mais novos primeiro; os que chegaram desde a última vez vêm marcados. */
function Mensagens({ recados, novas }: { recados: Recado[]; novas: ReadonlySet<string> }) {
  return (
    <section className="space-y-2">
      <h3 className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Mail className="size-4" /> Mensagens
      </h3>
      <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
        {recados.map((r) => (
          <li key={r.id} className={cn('space-y-1 rounded-md border p-3', novas.has(r.id) ? 'border-red-500/50 bg-red-500/5' : 'border-border')}>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {novas.has(r.id) && <span className="rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-medium text-white">Nova</span>}
              {quando(r.criadoEm)}
            </div>
            {r.sobre && <p className="text-xs italic text-muted-foreground">{r.sobre}</p>}
            <p className="whitespace-pre-wrap text-justify text-sm hyphens-auto">{r.texto}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const ICONE_NIVEL = { ok: CircleCheck, aviso: AlertTriangle, erro: CircleX } as const;
const COR_NIVEL = { ok: 'text-emerald-400', aviso: 'text-amber-300', erro: 'text-red-400' } as const;

/** O que precisa estar certo para o robô trabalhar: os problemas abertos, com o que fazer, e o resto recolhido. */
function Diagnostico({ itens, analisando, conferidoEm, analisar, irPara }: { itens: ItemDiagnostico[]; analisando: boolean; conferidoEm: number | null; analisar: () => void; irPara?: (d: Destino) => void }) {
  const [tudo, setTudo] = useState(false);
  const { nivel, problemas } = resumirDiagnostico(itens);
  const ruins = itens.filter((i) => i.nivel !== 'ok').sort((a, b) => (a.nivel === b.nivel ? 0 : a.nivel === 'erro' ? -1 : 1));
  const bons = itens.filter((i) => i.nivel === 'ok');
  const Icone = ICONE_NIVEL[nivel];
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <Stethoscope className="size-4" /> Diagnóstico
        </h3>
        <Button type="button" size="sm" variant="ghost" className="h-7" onClick={analisar} disabled={analisando}>
          <RefreshCw className={cn('size-3.5', analisando && 'animate-spin')} /> Analisar
        </Button>
      </div>
      <div className={cn('flex items-center gap-2 font-medium', COR_NIVEL[nivel])}>
        <Icone className="size-4" />
        {nivel === 'ok' ? 'Tudo certo' : `${problemas.length} ${problemas.length === 1 ? 'ponto para olhar' : 'pontos para olhar'}`}
        {conferidoEm != null && <span className="text-xs font-normal text-muted-foreground">· {new Date(conferidoEm).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })}</span>}
      </div>
      {ruins.length > 0 && (
        <ul className="space-y-2">
          {ruins.map((i) => {
            const I = ICONE_NIVEL[i.nivel];
            return (
              <li key={i.id} className="flex gap-2 rounded-md border border-border p-2.5">
                <I className={cn('mt-0.5 size-4 shrink-0', COR_NIVEL[i.nivel])} />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="font-medium">{i.titulo}</div>
                  {i.detalhe && <div className="break-words text-xs text-muted-foreground">{i.detalhe}</div>}
                  {i.fazer && <div className="text-justify text-xs hyphens-auto">{i.fazer}</div>}
                </div>
                {i.ir && irPara && (
                  <Button type="button" size="sm" variant="outline" className="h-7 shrink-0" onClick={() => irPara(i.ir as Destino)}>
                    {i.ir === 'olx' ? 'OLX' : 'Ir'} <ArrowRight className="size-3.5" />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {bons.length > 0 && (
        <button type="button" className="text-xs text-muted-foreground underline hover:text-foreground" onClick={() => setTudo(!tudo)}>
          {tudo ? 'Esconder o que está certo' : `Ver o que está certo (${bons.length})`}
        </button>
      )}
      {tudo && (
        <ul className="space-y-1">
          {bons.map((i) => (
            <li key={i.id} className="flex gap-2 text-xs">
              <CircleCheck className="mt-0.5 size-3.5 shrink-0 text-emerald-400" />
              <span>
                {i.titulo}
                {i.detalhe && <span className="text-muted-foreground"> · {i.detalhe}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Tela escurecida por cima da página: arrastar marca a área do print; um toque sem arrastar (ou Enter) leva a
 * janela inteira; Esc segue sem print.
 */
function MarcarArea({ concluir }: { concluir: (area: Area | null, semPrint?: boolean) => void }) {
  const [ini, setIni] = useState<{ x: number; y: number } | null>(null);
  const [fim, setFim] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') concluir(null, true);
      if (e.key === 'Enter') concluir(null);
    };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [concluir]);
  const area: Area | null = ini && fim ? { x: Math.min(ini.x, fim.x), y: Math.min(ini.y, fim.y), w: Math.abs(fim.x - ini.x), h: Math.abs(fim.y - ini.y) } : null;
  return (
    <div
      {...MARCA}
      className={cn('fixed inset-0 z-[70] cursor-crosshair touch-none select-none', !area && 'bg-black/45')}
      onPointerDown={(e) => {
        if ((e.target as Element).closest('button')) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setIni({ x: e.clientX, y: e.clientY });
        setFim({ x: e.clientX, y: e.clientY });
      }}
      onPointerMove={(e) => ini && setFim({ x: e.clientX, y: e.clientY })}
      onPointerUp={() => {
        if (!ini) return;
        concluir(area && area.w >= 12 && area.h >= 12 ? area : null);
      }}
    >
      {area && <div className="pointer-events-none absolute rounded-sm border-2 border-sky-400" style={{ left: area.x, top: area.y, width: area.w, height: area.h, boxShadow: '0 0 0 9999px rgba(0,0,0,0.45)' }} />}
      {!ini && (
        <div className="absolute left-1/2 top-4 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-border bg-card px-4 py-2 text-sm shadow-xl">
          <Camera className="size-4" /> Arraste sobre o que quer mostrar
          <Button size="sm" variant="outline" className="ml-2 h-7" onClick={() => concluir(null)}>
            Tela inteira
          </Button>
          <Button size="sm" variant="ghost" className="h-7" onClick={() => concluir(null, true)}>
            Sem print
          </Button>
        </div>
      )}
    </div>
  );
}

interface Reconhecedor {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
}
type ClasseReconhecedor = new () => Reconhecedor;
const classeDitado = (): ClasseReconhecedor | null => {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: ClasseReconhecedor; webkitSpeechRecognition?: ClasseReconhecedor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

const CHAVE_POSICAO = 'olx_assistente_top';

/**
 * O assistente: uma aba presa na borda direita de toda tela do /olx (dá para arrastar para cima e para baixo).
 * Tocar nela já começa o print: escurece a página, a pessoa marca a área (ou leva a tela inteira) e abre a
 * lateral com o print, o texto (digitado ou ditado) e Enviar. Os recados do Felipe aparecem no topo da lateral.
 */
export function Assistente({
  aba,
  api,
  recados = [],
  atualizar,
  diagnostico,
  irPara,
}: {
  aba: string;
  api: (caminho: string) => string;
  recados?: Recado[];
  atualizar?: () => void | Promise<void>;
  /** Sem ele (admin, configuração guiada), a lateral não mostra o diagnóstico. */
  diagnostico?: ItemDiagnostico[];
  irPara?: (d: Destino) => void;
}) {
  const [fase, setFase] = useState<'fechado' | 'marcando' | 'aberto'>('fechado');
  const [novas, setNovas] = useState<ReadonlySet<string>>(new Set());
  const [tipo, setTipo] = useState<TipoRelato>('bug');
  const [relato, setRelato] = useState('');
  const [parcial, setParcial] = useState('');
  const [imagem, setImagem] = useState<string | null>(null);
  const [montando, setMontando] = useState(false);
  const [ouvindo, setOuvindo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [podeDitar, setPodeDitar] = useState(false);
  const [topo, setTopo] = useState(50);
  const rec = useRef<Reconhecedor | null>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const print = useRef<ReturnType<typeof printDaJanela> | null>(null);
  const arrasto = useRef<{ y: number; topo: number; moveu: boolean } | null>(null);
  const pendentes = naoLidos(recados);
  const [analisando, setAnalisando] = useState(false);
  const [conferidoEm, setConferidoEm] = useState<number | null>(null);
  const comErro = diagnostico != null && resumirDiagnostico(diagnostico).nivel === 'erro';

  /** Lê o painel de novo (o diagnóstico se refaz com o que a extensão contou por último). */
  async function analisar() {
    setAnalisando(true);
    try {
      await atualizar?.();
    } finally {
      setAnalisando(false);
      setConferidoEm(Date.now());
    }
  }

  useEffect(() => {
    setPodeDitar(classeDitado() != null);
    try {
      const t = Number(localStorage.getItem(CHAVE_POSICAO));
      if (t >= 10 && t <= 90) setTopo(t);
    } catch {}
    return () => rec.current?.stop();
  }, []);

  /** Abre a lateral; os recados novos ficam marcados nela e o número da aba some. */
  async function abrirLateral() {
    setFase('aberto');
    if (diagnostico) void analisar();
    const ids = recados.filter((r) => r.lidoEm == null).map((r) => r.id);
    setNovas(new Set(ids));
    if (ids.length === 0) return;
    const r = await fetch(api('recados'), { method: 'POST', headers: CAB, body: '{}' }).catch(() => null);
    if (r?.ok) atualizar?.();
  }

  /** Começa a montar o print da janela já no toque, enquanto a pessoa marca a área. */
  function comecarPrint() {
    setMsg(null);
    const p = printDaJanela();
    p.catch(() => null);
    print.current = p;
    setFase('marcando');
  }

  async function concluirMarcacao(area: Area | null, semPrint = false) {
    const p = print.current;
    print.current = null;
    if (semPrint || !p) return void abrirLateral();
    setMontando(true);
    abrirLateral();
    try {
      const url = recortar(await p, area);
      if (url) setImagem(url);
      else setMsg({ ok: false, t: 'Não consegui montar o print. Tente de novo ou escolha uma imagem.' });
    } catch {
      setMsg({ ok: false, t: 'Não consegui montar o print. Tente de novo ou escolha uma imagem.' });
    } finally {
      setMontando(false);
    }
  }

  function fechar() {
    rec.current?.stop();
    setFase('fechado');
    if (msg?.ok) setMsg(null);
  }

  async function usarArquivo(f: File | null | undefined) {
    if (!f || !f.type.startsWith('image/')) return;
    const url = await arquivoParaPrint(f);
    if (url) setImagem(url);
    else setMsg({ ok: false, t: 'Não consegui ler essa imagem.' });
  }

  function ditar() {
    if (ouvindo) return void rec.current?.stop();
    const Classe = classeDitado();
    if (!Classe) return;
    const r = new Classe();
    r.lang = 'pt-BR';
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let final = '';
      let meio = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t;
        else meio += t;
      }
      if (final.trim()) setRelato((atual) => `${atual.trimEnd()}${atual.trim() ? ' ' : ''}${final.trim()}`.slice(0, MAX_TEXTO_RELATO));
      setParcial(meio);
    };
    r.onend = () => {
      setOuvindo(false);
      setParcial('');
    };
    r.onerror = (e) => {
      setOuvindo(false);
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') setMsg({ ok: false, t: 'O navegador não deixou usar o microfone. Libere no cadeado ao lado do endereço do site.' });
      else if (e.error !== 'no-speech' && e.error !== 'aborted') setMsg({ ok: false, t: 'O ditado parou. Toque no microfone de novo.' });
    };
    rec.current = r;
    setMsg(null);
    r.start();
    setOuvindo(true);
  }

  async function enviar() {
    rec.current?.stop();
    setEnviando(true);
    setMsg(null);
    try {
      const r = await fetch(api('relatos'), {
        method: 'POST',
        headers: CAB,
        body: JSON.stringify({ tipo, texto: relato, imagem, contexto: { aba, pagina: window.location.pathname, tela: `${window.innerWidth}×${window.innerHeight}` } }),
      });
      const j = (await r.json().catch(() => ({}))) as { erro?: string };
      if (!r.ok) return setMsg({ ok: false, t: j.erro ?? 'Não consegui enviar. Tente de novo.' });
      setRelato('');
      setImagem(null);
      setMsg({ ok: true, t: POR_TIPO[tipo].recebido });
    } catch {
      setMsg({ ok: false, t: 'Não consegui enviar. Confira a internet e tente de novo.' });
    } finally {
      setEnviando(false);
    }
  }

  const t = POR_TIPO[tipo];

  return (
    <>
      {fase === 'fechado' && (
        <button
          {...MARCA}
          type="button"
          aria-label={pendentes > 0 ? `Assistente: ${pendentes} ${pendentes === 1 ? 'mensagem nova' : 'mensagens novas'}` : 'Assistente: print e relato de bug ou melhoria'}
          title="Print e relato de bug ou melhoria"
          style={{ top: `${topo}%` }}
          className="fixed right-0 z-40 flex -translate-y-1/2 touch-none select-none flex-col items-center gap-2 rounded-l-lg border border-r-0 border-border bg-card px-2 py-3 text-xs font-medium text-muted-foreground shadow-lg hover:text-foreground"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            arrasto.current = { y: e.clientY, topo, moveu: false };
          }}
          onPointerMove={(e) => {
            const a = arrasto.current;
            if (!a) return;
            const dy = e.clientY - a.y;
            if (!a.moveu && Math.abs(dy) < 6) return;
            a.moveu = true;
            setTopo(Math.min(90, Math.max(10, a.topo + (dy / window.innerHeight) * 100)));
          }}
          onPointerUp={() => {
            const a = arrasto.current;
            arrasto.current = null;
            if (a?.moveu) {
              try {
                localStorage.setItem(CHAVE_POSICAO, String(Math.round(topo)));
              } catch {}
              return;
            }
            comecarPrint();
          }}
        >
          <MessageCircleQuestion className="size-5" />
          <span className="[writing-mode:vertical-rl] rotate-180 tracking-wide">Assistente</span>
          {comErro && pendentes === 0 && (
            <span title="O diagnóstico achou um problema" className="absolute -left-2 -top-2 flex size-5 items-center justify-center rounded-full bg-amber-500 text-[11px] font-bold leading-none text-black">
              !
            </span>
          )}
          {pendentes > 0 && (
            <span className="absolute -left-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-semibold leading-none text-white">
              {pendentes > 9 ? '9+' : pendentes}
            </span>
          )}
        </button>
      )}

      {fase === 'marcando' && <MarcarArea concluir={concluirMarcacao} />}

      {fase === 'aberto' && (
        <aside
          {...MARCA}
          role="dialog"
          aria-label="Assistente"
          className="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-border bg-card text-left text-sm shadow-2xl sm:w-[420px]"
          onPaste={(e) => {
            const f = [...e.clipboardData.files].find((x) => x.type.startsWith('image/'));
            if (f) {
              e.preventDefault();
              usarArquivo(f);
            }
          }}
        >
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <h2 className="flex items-center gap-2 font-medium">
              <MessageCircleQuestion className="size-4" /> Assistente
            </h2>
            <button type="button" aria-label="Fechar" className="text-muted-foreground hover:text-foreground" onClick={fechar}>
              <X className="size-5" />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {recados.length > 0 && <Mensagens recados={recados} novas={novas} />}
            {recados.length > 0 && <hr className="border-border" />}
            {diagnostico && (
              <>
                <Diagnostico
                  itens={diagnostico}
                  analisando={analisando}
                  conferidoEm={conferidoEm}
                  analisar={analisar}
                  irPara={
                    irPara &&
                    ((d) => {
                      irPara(d);
                      if (d !== 'olx') fechar();
                    })
                  }
                />
                <hr className="border-border" />
              </>
            )}

            <div role="radiogroup" aria-label="O que você quer mandar" className="grid grid-cols-2 gap-1 rounded-md border border-border p-1">
              {(['bug', 'melhoria'] as const).map((k) => {
                const { rotulo, Icone } = POR_TIPO[k];
                return (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={tipo === k}
                    onClick={() => {
                      setTipo(k);
                      setMsg(null);
                    }}
                    className={cn('flex items-center justify-center gap-2 rounded px-2 py-1.5 text-sm transition-colors', tipo === k ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}
                  >
                    <Icone className="size-4" /> {rotulo}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              {montando ? (
                <div className="flex h-40 items-center justify-center gap-2 rounded-md border border-dashed border-border text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" /> Montando o print…
                </div>
              ) : imagem ? (
                // eslint-disable-next-line @next/next/no-img-element -- data URL do próprio navegador
                <img src={imagem} alt="Print que vai junto" className="max-h-72 w-full rounded-md border border-border bg-background object-contain" />
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={comecarPrint} disabled={montando}>
                  <Camera className="size-4" /> {imagem ? 'Outro print' : 'Tirar print'}
                </Button>
                {imagem ? (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setImagem(null)}>
                    Sem print
                  </Button>
                ) : (
                  <Button type="button" variant="ghost" size="sm" onClick={() => arquivo.current?.click()}>
                    <ImagePlus className="size-4" /> Escolher imagem
                  </Button>
                )}
                <input ref={arquivo} type="file" accept="image/*" className="hidden" onChange={(e) => usarArquivo(e.target.files?.[0])} />
              </div>
            </div>

            <div className="space-y-2">
              <textarea
                className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                rows={5}
                maxLength={MAX_TEXTO_RELATO}
                value={relato}
                placeholder={t.exemplo}
                onChange={(e) => setRelato(e.target.value)}
              />
              {podeDitar && (
                <Button type="button" size="sm" variant={ouvindo ? 'destructive' : 'outline'} onClick={ditar}>
                  {ouvindo ? <MicOff className="size-4" /> : <Mic className="size-4" />} {ouvindo ? 'Parar o ditado' : 'Ditar'}
                </Button>
              )}
              {ouvindo && <p className={cn('text-xs', parcial ? 'text-foreground/70' : 'text-muted-foreground')}>{parcial || 'Ouvindo… pode falar.'}</p>}
            </div>

            {msg && <p className={cn('text-sm', msg.ok ? 'text-emerald-300' : 'text-red-300')}>{msg.t}</p>}
          </div>

          <div className="flex justify-end gap-2 border-t border-border px-4 py-3">
            <Button type="button" variant="ghost" onClick={fechar}>
              Fechar
            </Button>
            <Button type="button" onClick={enviar} disabled={enviando || montando || (!relato.trim() && !imagem)}>
              {enviando ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Enviar
            </Button>
          </div>
        </aside>
      )}
    </>
  );
}

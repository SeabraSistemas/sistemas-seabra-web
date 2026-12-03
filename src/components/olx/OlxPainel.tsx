'use client';

import Link from 'next/link';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, Bell, Check, ChevronDown, ChevronUp, Circle, CircleCheck, Download, ExternalLink, FileSpreadsheet, Info, LogOut, MessageCircle, Moon, Pause, Play, Plus, RefreshCw, Save, Search, Trash2 } from 'lucide-react';
import { Assistente } from '@/components/olx/Assistente';
import { SEM_PRINT } from '@/components/olx/print-da-tela';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  CATEGORIAS,
  descreverBusca,
  filtrosVazios,
  MAX_MARCAS,
  MAX_MODELOS,
  MAX_PAGINAS_RODADA,
  montarUrlsBusca,
  NEGOCIOS,
  nomeAutomatico,
  porRodada,
  rotuloEndereco,
  TIPOS_IMOVEL,
  ufsInteiras,
  UFS,
} from '@/lib/olx/busca-url';
import { MARCAS_CARRO, marcaPorSlug } from '@/lib/olx/catalogo-carros';
import type { Recado } from '@/lib/olx/recados';
import { ARQUIVO_EXTENSAO, LOJA_EXTENSAO, VERSAO_ATUAL_EXTENSAO, VERSAO_MINIMA_EXTENSAO, versaoMenor } from '@/lib/olx/extensao';
import { escolherTemplate, renderizar, sorteioFixo, variaveisDesconhecidas } from '@/lib/olx/mensagem';
import { HORA_HUMANA_FIM, HORA_HUMANA_INICIO, REGRAS_VAZIAS, type Busca, type CategoriaOlx, type Config, type EstadoRobo, type FiltrosBusca, type Lead, type StatusLead } from '@/lib/olx/tipos';
import type { Resumo } from '@/lib/olx/funil';

interface Telegram {
  /** O bot de avisos já foi configurado pelo administrador. */
  disponivel: boolean;
  ligado: boolean;
  nome: string | null;
  /** Link t.me assinado (vale 2 h) para ligar; null quando já está ligado. */
  link: string | null;
  bot: string | null;
}

interface Dados {
  cliente: { id: string; nome: string; email: string; papel: 'cliente' | 'admin'; ativoAte: number | null; assinaturaValida: boolean; extensaoPareada: boolean; telegram: Telegram };
  config: Config;
  estado: EstadoRobo;
  leads: Lead[];
  resumo: Resumo;
  recados: Recado[];
  /** null = pode trabalhar agora; senão, por que o robô está parado (horário, dia). */
  expediente: string | null;
  agora: number;
}

const CAB = { 'Content-Type': 'application/json', 'x-olx': '1' };
const ABAS = ['Resultados', 'O que buscar', 'Mensagem e horários', 'Extensão', 'Minha conta'] as const;
type Aba = (typeof ABAS)[number];

const ROTULO: Record<StatusLead, string> = { fila: 'Pronto para enviar', enviado: 'Enviado', respondeu: 'Respondeu', descartado: 'Descartado', ignorado: 'Ignorado', erro: 'Erro' };
const COR: Record<StatusLead, string> = {
  fila: 'bg-sky-500/15 text-sky-300',
  enviado: 'bg-amber-500/15 text-amber-300',
  respondeu: 'bg-emerald-500/20 text-emerald-300',
  descartado: 'bg-zinc-500/20 text-zinc-300',
  ignorado: 'bg-zinc-500/10 text-zinc-400',
  erro: 'bg-red-500/20 text-red-300',
};
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

const quando = (ms: number | null) =>
  ms == null ? '—' : new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
/** "30/11/26 14:05", no relógio de Brasília. */
const dataHora = (ms: number | null) =>
  ms == null ? '' : new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '');
const linkConversa = (id: string) => `https://chat.olx.com.br/?list-id=${encodeURIComponent(id)}`;
const dia = (ms: number | null) => (ms == null ? '—' : new Date(ms).toLocaleDateString('pt-BR'));
const dinheiro = (n: number | null) => (n == null ? '—' : `R$ ${n.toLocaleString('pt-BR')}`);
const numOuNull = (t: string) => (t.trim() === '' ? null : Number(t));
const horas = (de: number, ate: number) => Array.from({ length: ate - de + 1 }, (_, i) => de + i);
const texto = 'text-justify text-sm text-muted-foreground hyphens-auto';

const campo = 'h-9 w-full rounded-md border border-border bg-background px-2 text-sm';
const area = 'w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm';

/** Fecha o que estiver aberto (lista, explicação) ao tocar fora, apertar Esc ou rolar a página (`rolar`). */
function useFecharFora(ref: React.RefObject<HTMLElement | null>, aberto: boolean, fechar: () => void, rolar = false) {
  const f = useRef(fechar);
  useEffect(() => {
    f.current = fechar;
  });
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      // Tocar no assistente não fecha a lista aberta: ela tem de sair no print.
      if (e.target instanceof Element && e.target.closest(`[${SEM_PRINT}]`)) return;
      if (ref.current && !ref.current.contains(e.target as Node)) f.current();
    };
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && f.current();
    const rolou = () => f.current();
    document.addEventListener('pointerdown', fora);
    document.addEventListener('keydown', tecla);
    if (rolar) window.addEventListener('scroll', rolou, true);
    return () => {
      document.removeEventListener('pointerdown', fora);
      document.removeEventListener('keydown', tecla);
      if (rolar) window.removeEventListener('scroll', rolou, true);
    };
  }, [aberto, ref, rolar]);
}

/** O "i" ao lado de um rótulo: um toque abre a explicação, tocar fora fecha. */
function Explica({ partes }: { partes: string[] }) {
  const [pos, setPos] = useState<React.CSSProperties | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  useFecharFora(ref, pos != null, () => setPos(null), true);
  function alternar() {
    if (pos) return setPos(null);
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const largura = Math.min(340, window.innerWidth - 16);
    const left = Math.max(8, Math.min(r.left - 8, window.innerWidth - largura - 8));
    setPos(r.bottom + 280 < window.innerHeight ? { left, width: largura, top: r.bottom + 6 } : { left, width: largura, bottom: window.innerHeight - r.top + 6 });
  }
  return (
    <span ref={ref} className="inline-flex">
      <button
        type="button"
        aria-label="Como funciona"
        aria-expanded={pos != null}
        onClick={alternar}
        className={cn('inline-flex size-5 items-center justify-center rounded-full hover:text-foreground', pos ? 'text-foreground' : 'text-muted-foreground')}
      >
        <Info className="size-4" />
      </button>
      {pos && (
        <span role="note" style={pos} className="fixed z-50 block space-y-2 rounded-md border border-border bg-card p-3 text-sm font-normal leading-relaxed text-foreground shadow-xl">
          {partes.map((p, i) => (
            <span key={i} className="block text-justify hyphens-auto">
              {p}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

/** Rótulo de campo. Com `info`, ganha o "i" e vira div (um botão dentro de <label> roubaria o clique do campo). */
function Rotulo({ texto: t, children, dica, info }: { texto: string; children: React.ReactNode; dica?: string; info?: string[] }) {
  const Caixa = info ? 'div' : 'label';
  return (
    <Caixa className="block space-y-1">
      <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
        {t}
        {info && <Explica partes={info} />}
      </span>
      {children}
      {dica && <span className="block text-xs text-muted-foreground/80">{dica}</span>}
    </Caixa>
  );
}

/**
 * Faixa que pode ficar em aberto (ano, km): com "Qualquer" marcado os campos somem e o valor é apagado.
 * Desmarcar mostra os campos vazios; o estado "aberto" é só da tela, porque vazio e "qualquer" são a mesma coisa.
 */
function FaixaLivre({ titulo, qualquer, caixa, vazio, limpar, children }: { titulo: string; qualquer: string; caixa?: string; vazio: boolean; limpar: () => void; children: React.ReactNode }) {
  const [aberta, setAberta] = useState(false);
  const livre = vazio && !aberta;
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
        <span className="text-xs font-medium text-muted-foreground">{titulo}</span>
        <label className="flex items-center gap-1.5 whitespace-nowrap text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={livre}
            onChange={(e) => {
              setAberta(!e.target.checked);
              if (e.target.checked) limpar();
            }}
          />
          {qualquer}
        </label>
      </div>
      {livre ? (
        <button type="button" onClick={() => setAberta(true)} className="flex h-9 w-full items-center truncate whitespace-nowrap rounded-md border border-dashed border-border px-2 text-sm text-muted-foreground hover:text-foreground">
          {caixa ?? qualquer}
        </button>
      ) : (
        children
      )}
    </div>
  );
}

function Numero({ valor, onChange, ...r }: { valor: number | null; onChange: (n: number | null) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return <input {...r} type="number" className={campo} value={valor ?? ''} onChange={(e) => onChange(numOuNull(e.target.value))} />;
}

interface Opcao {
  valor: string;
  rotulo: string;
  /** Título do grupo (o estado, na lista de municípios). */
  grupo?: string;
}

/** Lista de marcar que abre por cima: escolhe um ou vários, sem digitar. O filtro só encurta a lista. */
function ListaMarcar({ resumo, opcoes, marcados, alternar, limpar, filtro, bloqueio }: {
  resumo: string;
  opcoes: Opcao[];
  marcados: Set<string>;
  alternar: (valor: string) => void;
  limpar: () => void;
  /** Texto do filtro dentro da lista (para listas longas, como os 645 municípios de SP). */
  filtro?: string;
  /** Motivo de a lista estar fechada (ex.: escolher o estado antes). */
  bloqueio?: string | null;
}) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  useFecharFora(ref, aberto, () => setAberto(false));
  const q = semAcento(busca);
  const visiveis = q ? opcoes.filter((o) => semAcento(o.rotulo).includes(q)) : opcoes;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={Boolean(bloqueio)}
        aria-expanded={aberto}
        onClick={() => setAberto(!aberto)}
        className={cn(campo, 'flex items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-60', aberto && 'border-foreground')}
      >
        <span className={cn('truncate', (bloqueio || marcados.size === 0) && 'text-muted-foreground')}>{bloqueio || resumo}</span>
        <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', aberto && 'rotate-180')} />
      </button>
      {aberto && (
        <div className="absolute inset-x-0 top-10 z-30 rounded-md border border-border bg-card shadow-xl">
          <div className="flex items-center gap-2 border-b border-border p-2">
            {filtro ? (
              <input className={cn(campo, 'h-8')} value={busca} placeholder={filtro} onChange={(e) => setBusca(e.target.value)} />
            ) : (
              <span className="flex-1 text-xs text-muted-foreground">{marcados.size === 0 ? 'Nada marcado' : `${marcados.size} marcado${marcados.size === 1 ? '' : 's'}`}</span>
            )}
            {marcados.size > 0 && (
              <button type="button" className="shrink-0 text-xs text-muted-foreground underline hover:text-foreground" onClick={limpar}>
                Desmarcar tudo
              </button>
            )}
          </div>
          <div className="max-h-72 overflow-y-auto p-1">
            {visiveis.map((o, i) => (
              <Fragment key={o.valor}>
                {o.grupo && (i === 0 || visiveis[i - 1].grupo !== o.grupo) && (
                  <div className="sticky top-0 z-10 bg-card px-2 pb-1 pt-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{o.grupo}</div>
                )}
                <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted/50">
                  <input type="checkbox" checked={marcados.has(o.valor)} onChange={() => alternar(o.valor)} />
                  {o.rotulo}
                </label>
              </Fragment>
            ))}
            {visiveis.length === 0 && <p className="px-2 py-3 text-sm text-muted-foreground">Nada com esse nome nos estados marcados.</p>}
          </div>
          <div className="flex justify-end border-t border-border p-2">
            <Button size="sm" type="button" onClick={() => setAberto(false)}>
              Pronto
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Etiquetas soltas com ×. */
function Chips({ itens, tirar }: { itens: { chave: string; rotulo: string }[]; tirar: (chave: string) => void }) {
  if (itens.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {itens.map((x) => (
        <span key={x.chave} className="inline-flex items-center gap-1 rounded-full border border-border bg-background py-1 pl-2.5 pr-1.5 text-xs">
          {x.rotulo}
          <button type="button" aria-label={`Tirar ${x.rotulo}`} className="rounded-full px-1 text-muted-foreground hover:text-foreground" onClick={() => tirar(x.chave)}>
            ×
          </button>
        </span>
      ))}
    </div>
  );
}

/**
 * Palavras uma a uma: escreve, toca em Adicionar (ou Enter) e ela vira etiqueta. Vírgula também separa, para
 * quem digitar "leilão, sinistro" de uma vez. Ao sair do campo, o que ficou escrito entra sozinho (não se perde).
 */
function Etiquetas({ valor, onChange, placeholder, max = 20 }: { valor: string[]; onChange: (v: string[]) => void; placeholder?: string; max?: number }) {
  const [t, setT] = useState('');
  function adicionar() {
    const novas = t.split(',').map((s) => s.trim().slice(0, 60)).filter(Boolean);
    if (novas.length === 0) return;
    const ja = new Set(valor.map(semAcento));
    const junta = [...valor];
    for (const n of novas) {
      if (!ja.has(semAcento(n))) {
        junta.push(n);
        ja.add(semAcento(n));
      }
    }
    onChange(junta.slice(0, max));
    setT('');
  }
  const cheio = valor.length >= max;
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          className={campo}
          value={t}
          disabled={cheio}
          placeholder={cheio ? `Limite de ${max} palavras` : placeholder}
          onChange={(e) => setT(e.target.value)}
          onBlur={adicionar}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              adicionar();
            }
          }}
        />
        <Button type="button" variant="outline" className="h-9 shrink-0" disabled={cheio || !t.trim()} onClick={adicionar}>
          <Plus className="size-4" /> Adicionar
        </Button>
      </div>
      <Chips itens={valor.map((v) => ({ chave: v, rotulo: v }))} tirar={(c) => onChange(valor.filter((v) => v !== c))} />
    </div>
  );
}

const MAX_VARIACOES = 10;

type Exemplo = { titulo: string; cidade: string; preco: number };
/** Anúncio de mentira para a prévia da mensagem. */
const EXEMPLO: Record<'carros' | 'imoveis' | 'produto', Exemplo> = {
  carros: { titulo: 'Toyota Hilux CD SRX 4X4 2024', cidade: 'Joinville', preco: 275900 },
  imoveis: { titulo: 'Apartamento 2 quartos com suíte no Centro', cidade: 'Joinville', preco: 450000 },
  produto: { titulo: 'Vara de pesca Shimano 1,80 m', cidade: 'Joinville', preco: 350 },
};

/**
 * Variações da mensagem, uma caixa para cada; cada envio sorteia uma. Sem quebra de linha (vai numa mensagem
 * só). Embaixo, a prévia de cada variação com um anúncio de exemplo.
 */
function Variacoes({ valor, onChange, minimo, vazio, exemplo }: { valor: string[]; onChange: (v: string[]) => void; minimo: number; vazio?: React.ReactNode; exemplo: Exemplo }) {
  const desconhecidas = [...new Set(valor.flatMap(variaveisDesconhecidas))];
  const escritas = valor.map((v, i) => ({ v, i })).filter((x) => x.v.trim());
  // A prévia sorteia as palavras entre colchetes; "Sortear de novo" refaz o sorteio.
  const [sorteio, setSorteio] = useState(0);
  return (
    <div className="space-y-3">
      {valor.length === 0 && vazio}
      {valor.map((v, i) => (
        <div key={i} className="space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Variação {i + 1}</span>
            {valor.length > minimo && (
              <button type="button" className="inline-flex items-center gap-1 hover:text-red-300" onClick={() => onChange(valor.filter((_, j) => j !== i))}>
                <Trash2 className="size-3.5" /> Tirar
              </button>
            )}
          </div>
          <textarea
            className={area}
            rows={2}
            value={v}
            placeholder={i === 0 ? '[Olá|Oi], tudo bem? Vi seu anúncio do {titulo} em {cidade}. Ainda está disponível?' : 'Outro jeito de dizer a mesma coisa'}
            onChange={(e) => onChange(valor.map((x, j) => (j === i ? e.target.value.replace(/\s*\n+\s*/g, ' ') : x)))}
          />
        </div>
      ))}
      {desconhecidas.length > 0 && <p className="text-sm text-amber-300">Variável que não existe: {desconhecidas.map((v) => `{${v}}`).join(', ')}. Ela iria como está para o anunciante.</p>}
      {escritas.length > 0 && (
        <div className="space-y-1.5 rounded-md bg-muted/40 p-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>Prévia com um anúncio de exemplo ({exemplo.titulo})</span>
            <button type="button" className="underline hover:text-foreground" onClick={() => setSorteio(sorteio + 1)}>
              Sortear de novo
            </button>
          </div>
          {escritas.map(({ v, i }) => (
            <p key={`${i}-${sorteio}`} className="text-justify hyphens-auto">
              <span className="mr-1 text-xs text-muted-foreground">{i + 1}.</span>“{renderizar(v, exemplo)}”
            </p>
          ))}
        </div>
      )}
      {valor.length < MAX_VARIACOES ? (
        <Button type="button" variant="outline" size="sm" onClick={() => onChange([...valor, ''])}>
          <Plus className="size-4" /> {valor.length === 0 ? 'Escrever mensagem só para esta busca' : 'Adicionar variação'}
        </Button>
      ) : (
        <p className="text-xs text-muted-foreground">Limite de {MAX_VARIACOES} variações.</p>
      )}
    </div>
  );
}

export function OlxPainel({ eu, alvo }: { eu: { nome: string; papel: 'cliente' | 'admin' }; alvo: string | null }) {
  const [dados, setDados] = useState<Dados | null>(null);
  const [cfg, setCfg] = useState<Config | null>(null);
  const [sujo, setSujo] = useState(false);
  const [aba, setAba] = useState<Aba>('Resultados');
  const [aviso, setAviso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const api = useCallback((caminho: string) => `/olx/api/${caminho}${alvo ? `?c=${encodeURIComponent(alvo)}` : ''}`, [alvo]);

  const carregar = useCallback(async () => {
    try {
      const r = await fetch(api('painel'), { cache: 'no-store' });
      if (r.status === 401) return void (window.location.href = '/olx/entrar');
      if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { erro?: string } | null)?.erro ?? `HTTP ${r.status}`);
      const d = (await r.json()) as Dados;
      setDados(d);
      setCfg((atual) => (atual && sujo ? atual : d.config));
      setErro(null);
    } catch (e) {
      setErro(`Não consegui ler o painel: ${String((e as Error).message)}`);
    }
  }, [api, sujo]);

  useEffect(() => {
    carregar();
    const t = setInterval(carregar, 20_000);
    return () => clearInterval(t);
  }, [carregar]);

  const mexer = (f: (c: Config) => Config) => {
    setCfg((c) => (c ? f(c) : c));
    setSujo(true);
    setAviso(null);
  };

  async function salvar(proxima?: Config) {
    const alvoCfg = proxima ?? cfg;
    if (!alvoCfg) return;
    const r = await fetch(api('config'), { method: 'PUT', headers: CAB, body: JSON.stringify(alvoCfg) });
    if (!r.ok) return setErro('Não consegui salvar. Tente de novo.');
    const j = (await r.json()) as { config: Config; buscasDescartadas: number };
    setCfg(j.config);
    setSujo(false);
    setErro(null);
    setAviso(j.buscasDescartadas > 0 ? `Salvo. ${j.buscasDescartadas} busca(s) ficaram de fora: o endereço colado precisa ser da olx.com.br.` : 'Salvo.');
    carregar();
  }

  async function mudarLead(id: string, status: 'respondeu' | 'descartado' | 'fila') {
    await fetch(api('leads'), { method: 'PATCH', headers: CAB, body: JSON.stringify({ id, status }) });
    carregar();
  }

  /** Tira a pausa manual e a automática (bloqueio/verificação da OLX), que o cliente já conferiu no navegador. */
  async function retomar() {
    if (!cfg || !dados) return;
    if (dados.estado.pausadoAte > dados.agora) {
      const r = await fetch(api('retomar'), { method: 'POST', headers: CAB, body: '{}' });
      if (!r.ok) return setErro('Não consegui retomar. Tente de novo.');
    }
    if (!cfg.pausado) return void carregar();
    const n = { ...cfg, pausado: false };
    setCfg(n);
    await salvar(n);
  }

  /** Devolve o recado para mostrar ao lado do botão. */
  async function buscarAgora(): Promise<string> {
    const r = await fetch(api('buscar-agora'), { method: 'POST', headers: CAB, body: '{}' });
    if (!r.ok) return 'Não consegui pedir a busca. Tente de novo.';
    const j = (await r.json()) as { buscas: number; ativas: number };
    carregar();
    if (j.ativas === 0) return 'Nenhuma busca ligada em O que buscar.';
    if (j.buscas === 0) return 'O robô acabou de buscar. Espere uns 2 minutos para pedir de novo.';
    return dados?.expediente
      ? `Pedido feito, mas o robô está descansando (${dados.expediente}). A busca roda quando ele voltar.`
      : 'Pedido feito. Com o Chrome aberto, a busca começa em até 1 minuto e o placar abaixo se atualiza sozinho.';
  }

  if (!dados || !cfg) return <main className="mx-auto max-w-6xl p-6 text-sm text-muted-foreground">{erro ?? 'Carregando…'}</main>;

  const { estado, cliente } = dados;
  const inicioHoje = new Date(new Date(dados.agora).setHours(0, 0, 0, 0)).getTime();
  const hoje = estado.envios.filter((e) => e >= inicioHoje).length;
  const pausaAuto = estado.pausadoAte > dados.agora;
  const parado = cfg.pausado || pausaAuto;
  const modo = parado ? 'Pausado' : cfg.modoSimulado ? 'Ensaio (só mapeia)' : 'Enviando';
  const extensaoViva = estado.extensaoVistaEm != null && dados.agora - estado.extensaoVistaEm < 5 * 60_000;
  const extensaoVelha = estado.extensaoVersao != null && versaoMenor(estado.extensaoVersao, VERSAO_ATUAL_EXTENSAO);
  const extensaoParada = estado.extensaoVersao != null && versaoMenor(estado.extensaoVersao, VERSAO_MINIMA_EXTENSAO);

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      {alvo && (
        <Link href="/olx/admin" className="flex items-center gap-2 rounded-md border border-sky-500/40 bg-sky-500/10 p-2 text-sm text-sky-200">
          <ArrowLeft className="size-4" /> Você está no painel de <strong>{cliente.nome}</strong> ({cliente.email}). Voltar para a lista de clientes.
        </Link>
      )}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Prospecção OLX</h1>
          <p className="text-sm text-muted-foreground">{cliente.nome}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={cn('rounded-full px-3 py-1 font-medium', parado ? 'bg-zinc-500/20' : cfg.modoSimulado ? 'bg-sky-500/20 text-sky-300' : 'bg-red-500/25 text-red-300')}>{modo}</span>
          <button
            type="button"
            onClick={() => setAba('Extensão')}
            title="Quem liga o robô é a extensão do Chrome, conectada a esta conta e com o Chrome aberto."
            className={cn('rounded-full px-3 py-1 hover:underline', extensaoViva ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300')}
          >
            Robô: {extensaoViva ? 'ligado' : !cliente.extensaoPareada ? 'desligado (extensão não conectada)' : 'desligado (Chrome fechado?)'}
          </button>
          <span className={cn('rounded-full px-3 py-1', estado.sessao === 'ok' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-muted')}>
            OLX: {estado.sessao === 'ok' ? 'logado' : estado.sessao === 'verificacao' ? 'pediu verificação' : estado.sessao === 'expirada' ? 'deslogado' : 'não conferido'}
          </span>
          {dados.expediente && !parado && (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1" title="O robô só trabalha em horário de gente.">
              <Moon className="size-3" /> Descansando: {dados.expediente}
            </span>
          )}
          <span className="rounded-full bg-muted px-3 py-1">Hoje: {hoje}/{cfg.ritmo.maxPorDia}</span>
          <Button
            size="sm"
            variant={parado ? 'default' : 'outline'}
            title={parado ? 'O robô volta a buscar e enviar no horário de trabalho.' : 'Freio de mão: o robô para de buscar e enviar até você retomar. Não é o que liga o robô; quem liga é a extensão do Chrome.'}
            onClick={() => {
              if (parado) return void retomar();
              const n = { ...cfg, pausado: true };
              setCfg(n);
              salvar(n);
            }}
          >
            {parado ? <Play className="size-4" /> : <Pause className="size-4" />} {parado ? 'Retomar o robô' : 'Pausar o robô'}
          </Button>
          {eu.papel === 'admin' && !alvo && <Link href="/olx/admin" className="rounded-md border border-border px-3 py-1.5">Clientes</Link>}
          <form method="post" action="/olx/api/sair">
            <Button size="sm" variant="ghost" type="submit"><LogOut className="size-4" /> Sair</Button>
          </form>
        </div>
      </header>

      {!cliente.assinaturaValida && (
        <p className="flex items-start gap-2 rounded-md border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" /> <span>A assinatura venceu{cliente.ativoAte ? ` em ${dia(cliente.ativoAte)}` : ''}: o robô parou. Fale comigo para renovar.</span>
        </p>
      )}
      {!extensaoViva && cliente.assinaturaValida && (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-100">
          <div className="flex min-w-0 flex-1 items-start gap-2">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-300" />
            {!cliente.extensaoPareada ? (
              <p className="text-justify hyphens-auto">
                <strong>O robô está desligado porque a extensão do Chrome ainda não entrou nesta conta.</strong> Com ela instalada (versão {VERSAO_ATUAL_EXTENSAO}), recarregue esta
                página no mesmo Chrome: ela entra sozinha em <strong>{cliente.email}</strong>. Em versão mais antiga, clique no ícone dela na barra do Chrome (peça de quebra-cabeça) e
                entre com esse e-mail e a senha deste painel. Ainda não instalou? Veja em Como ligar.
              </p>
            ) : (
              <p className="text-justify hyphens-auto">
                <strong>O robô está desligado: a extensão não dá sinal desde {estado.extensaoVistaEm ? quando(estado.extensaoVistaEm) : 'nunca'}.</strong> Confira se o Chrome em que
                ela está instalada está aberto e o computador ligado. Ela conversa com o painel a cada minuto, até fora do horário de trabalho.
              </p>
            )}
          </div>
          <Button size="sm" variant="outline" onClick={() => setAba('Extensão')}>
            Como ligar
          </Button>
        </div>
      )}
      {estado.ultimoErro && (
        <p className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" /> <span>{estado.ultimoErro}</span>
        </p>
      )}
      {extensaoVelha && (
        <p className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" /> <span>
            {extensaoParada
              ? `A extensão instalada é a ${estado.extensaoVersao} e não trabalha mais. Baixe a ${VERSAO_ATUAL_EXTENSAO} na aba Extensão.`
              : `A extensão instalada é a ${estado.extensaoVersao}; a atual é a ${VERSAO_ATUAL_EXTENSAO}. Baixe de novo na aba Extensão.`}
          </span>
        </p>
      )}
      {(erro || aviso) && <p className={cn('rounded-md p-2 text-sm', erro ? 'bg-red-500/15 text-red-300' : 'bg-emerald-500/15 text-emerald-300')}>{erro ?? aviso}</p>}

      <PrimeirosPassos dados={dados} cfg={cfg} irPara={setAba} />

      <nav className="flex flex-wrap gap-1 border-b border-border">
        {ABAS.map((a) => (
          <button key={a} onClick={() => setAba(a)} className={cn('-mb-px border-b-2 px-4 py-2 text-sm', aba === a ? 'border-foreground font-medium' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            {a}
          </button>
        ))}
      </nav>

      {aba === 'Resultados' && <Resultados dados={dados} mudarLead={mudarLead} buscarAgora={buscarAgora} />}
      {aba === 'O que buscar' && <Buscas cfg={cfg} mexer={mexer} />}
      {aba === 'Mensagem e horários' && <MensagemRitmo cfg={cfg} prontos={dados.resumo.porStatus.fila} mexer={mexer} salvarAgora={salvar} />}
      {aba === 'Extensão' && <Extensao dados={dados} viva={extensaoViva} />}
      {aba === 'Minha conta' && <Conta dados={dados} proprio={!alvo} api={api} recarregar={carregar} />}

      {sujo && (aba === 'O que buscar' || aba === 'Mensagem e horários') && (
        <div className="sticky bottom-4 flex items-center justify-between rounded-lg border border-border bg-card p-3 shadow-lg">
          <span className="text-sm text-muted-foreground">Alterações ainda não salvas.</span>
          <Button onClick={() => salvar()}>
            <Save className="size-4" /> Salvar
          </Button>
        </div>
      )}
      <Assistente aba={aba} api={api} recados={dados.recados ?? []} atualizar={carregar} />
    </main>
  );
}

function PrimeirosPassos({ dados, cfg, irPara }: { dados: Dados; cfg: Config; irPara: (a: Aba) => void }) {
  // Minimizado fica guardado neste navegador, por conta. (Só desenha depois que os dados chegam, já no navegador.)
  const chave = `olx_passos_min_${dados.cliente.id}`;
  const [minimizado, setMinimizado] = useState(() => {
    try {
      return localStorage.getItem(chave) === '1';
    } catch {
      return false;
    }
  });
  function trocar(v: boolean) {
    setMinimizado(v);
    try {
      if (v) localStorage.setItem(chave, '1');
      else localStorage.removeItem(chave);
    } catch {}
  }
  const passos: { feito: boolean; titulo: string; aba: Aba }[] = [
    { feito: dados.cliente.extensaoPareada, titulo: `Entrar na extensão do Chrome com este e-mail (${dados.cliente.email})`, aba: 'Extensão' },
    { feito: cfg.buscas.some((b) => b.ativa), titulo: 'Dizer o que buscar (o produto, o estado, o preço)', aba: 'O que buscar' },
    { feito: dados.leads.length > 0, titulo: 'Deixar o robô fazer a primeira busca (no ensaio ele só mapeia, não envia)', aba: 'Resultados' },
    { feito: !cfg.modoSimulado, titulo: 'Conferir o que o ensaio mapeou e ligar o envio', aba: 'Mensagem e horários' },
    ...(dados.cliente.telegram.disponivel ? [{ feito: dados.cliente.telegram.ligado, titulo: 'Ligar os avisos no Telegram (saber na hora quem respondeu)', aba: 'Minha conta' as Aba }] : []),
  ];
  if (passos.every((p) => p.feito)) return null;
  const feitos = passos.filter((p) => p.feito).length;
  if (minimizado) {
    return (
      <section className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-2 text-sm">
        <span>
          <span className="font-medium">Primeiros passos</span> <span className="text-muted-foreground">· {feitos} de {passos.length} feitos</span>
        </span>
        <Button size="sm" variant="ghost" onClick={() => trocar(false)}>
          <ChevronDown className="size-4" /> Mostrar
        </Button>
      </section>
    );
  }
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="font-medium">
          Primeiros passos <span className="text-sm font-normal text-muted-foreground">· {feitos} de {passos.length} feitos</span>
        </h2>
        <Button size="sm" variant="ghost" onClick={() => trocar(true)}>
          <ChevronUp className="size-4" /> Minimizar
        </Button>
      </div>
      <ol className="space-y-1.5 text-sm">
        {passos.map((p, i) => (
          <li key={i}>
            <button onClick={() => irPara(p.aba)} className={cn('flex items-center gap-2 text-left', p.feito ? 'text-muted-foreground line-through' : 'hover:underline')}>
              {p.feito ? <CircleCheck className="size-4 text-emerald-400" /> : <Circle className="size-4" />} {p.titulo}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

type Visao = 'enviadas' | 'responderam' | 'aguardando' | 'semResposta' | 'fila' | 'ignorados' | 'erros' | 'todos';

/** Cada recorte da lista. Os de envio ordenam pela hora do envio; os outros, pela hora em que o anúncio foi achado. */
const VISOES: Record<Visao, { rotulo: string; de: (l: Lead) => boolean; porEnvio: boolean }> = {
  enviadas: { rotulo: 'Mensagens enviadas', de: (l) => l.real && l.enviadoEm != null, porEnvio: true },
  responderam: { rotulo: 'Responderam', de: (l) => l.real && l.status === 'respondeu', porEnvio: true },
  aguardando: { rotulo: 'Aguardando resposta', de: (l) => l.real && l.status === 'enviado', porEnvio: true },
  semResposta: { rotulo: 'Sem resposta', de: (l) => l.real && l.enviadoEm != null && l.status === 'descartado', porEnvio: true },
  fila: { rotulo: 'Prontos para enviar', de: (l) => l.status === 'fila', porEnvio: false },
  ignorados: { rotulo: 'Ignorados', de: (l) => l.status === 'ignorado', porEnvio: false },
  erros: { rotulo: 'Erros', de: (l) => l.status === 'erro', porEnvio: false },
  todos: { rotulo: 'Todos', de: () => true, porEnvio: false },
};

function situacao(l: Lead, agora: number): string {
  if (l.status === 'respondeu') return `Respondeu ${dataHora(l.respondeuEm)}`.trim();
  if (l.status === 'enviado' && !l.real) return 'Ensaio antigo: digitada, não enviada';
  if (l.status === 'enviado') {
    const dias = l.enviadoEm == null ? 0 : Math.floor((agora - l.enviadoEm) / 86_400_000);
    return dias >= 1 ? `Aguardando há ${dias} ${dias === 1 ? 'dia' : 'dias'}` : 'Aguardando resposta';
  }
  if (l.status === 'descartado' && l.enviadoEm != null) return 'Sem resposta';
  return ROTULO[l.status];
}

/** Planilha (CSV com ; e BOM, abre direto no Excel em português) do recorte que está na tela. */
function baixarPlanilha(lista: Lead[], nome: string, agora: number) {
  const cel = (v: unknown) => {
    let t = v == null ? '' : String(v);
    if (/^[=+\-@]/.test(t)) t = `'${t}`; // título de anúncio nunca vira fórmula no Excel
    return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const cab = ['enviada_em', 'anuncio', 'preco', 'cidade', 'situacao', 'respondeu_em', 'link_anuncio', 'link_conversa', 'mensagem', 'encontrado_em', 'motivo'];
  const corpo = lista.map((l) =>
    [dataHora(l.enviadoEm), l.titulo, l.preco ?? '', l.cidade, situacao(l, agora), dataHora(l.respondeuEm), l.url, l.enviadoEm != null && l.real ? linkConversa(l.id) : '', l.mensagem ?? '', dataHora(l.encontradoEm), l.motivo ?? '']
      .map(cel)
      .join(';'),
  );
  const blob = new Blob(['﻿' + [cab.join(';'), ...corpo].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `prospeccao-olx-${nome}-${new Date(agora).toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function Grande({ ativo, numero, rotulo, cor, extra, onClick }: { ativo: boolean; numero: number; rotulo: string; cor?: string; extra?: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cn('rounded-lg border p-4 text-left transition-colors', ativo ? 'border-foreground bg-muted/40' : 'border-border hover:bg-muted/20')}>
      <div className={cn('text-3xl font-semibold tabular-nums', cor)}>{numero}</div>
      <div className="mt-1 text-sm">{rotulo}</div>
      {extra && <div className="text-xs text-muted-foreground">{extra}</div>}
    </button>
  );
}

/** O que o robô leu na última rodada de cada busca ligada, e o botão para buscar já. */
function Placar({ dados, buscarAgora }: { dados: Dados; buscarAgora: () => Promise<string> }) {
  const [recado, setRecado] = useState<string | null>(null);
  const [pedindo, setPedindo] = useState(false);
  const ativas = dados.config.buscas.filter((b) => b.ativa);
  const lugares = (b: Busca) => {
    const m = b.montada;
    if (!m) return null;
    if (m.municipios.length > 0) return m.municipios.map((x) => x.nome).join(', ');
    return m.ufs.length > 0 ? m.ufs.map((u) => u.toUpperCase()).join(', ') : null;
  };
  return (
    <div className="space-y-2 rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto font-medium">O que o robô leu na última busca</h2>
        <Button
          size="sm"
          variant="outline"
          disabled={pedindo || ativas.length === 0}
          onClick={async () => {
            setPedindo(true);
            setRecado(await buscarAgora());
            setPedindo(false);
          }}
        >
          <RefreshCw className={cn('size-4', pedindo && 'animate-spin')} /> Buscar agora
        </Button>
      </div>
      {recado && <p className="text-sm text-sky-200">{recado}</p>}
      {ativas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma busca ligada. Diga o que buscar na aba O que buscar.</p>
      ) : (
        <ul className="space-y-1.5 text-sm">
          {ativas.map((b) => {
            const l = dados.estado.leituras?.[b.id];
            const onde = lugares(b);
            const cheias = l != null && l.porPagina.length > 0 && Math.min(...l.porPagina) >= 45;
            return (
              <li key={b.id}>
                <span className="font-medium">{b.nome}</span>
                {l == null ? (
                  <span className="text-muted-foreground"> · ainda não buscou</span>
                ) : (
                  <>
                    <span className="text-muted-foreground"> · {dataHora(l.em)}</span>
                    <div className="text-muted-foreground">
                      Leu {l.lidos} {l.lidos === 1 ? 'anúncio' : 'anúncios'} em {l.porPagina.length} {l.porPagina.length === 1 ? 'página' : 'páginas'}
                      {l.porPagina.length > 1 && ` (${l.porPagina.join(' + ')})`}
                      {l.foraDoLugar > 0 && ` · ${l.foraDoLugar} de fora ${onde ? `de ${onde}` : 'das cidades escolhidas'}`}
                      {l.jaConhecidos > 0 && ` · ${l.jaConhecidos} já vistos antes`}
                      {` · ${l.novos} ${l.novos === 1 ? 'novo' : 'novos'}`}
                      {' · '}
                      <span className={l.prontos > 0 ? 'text-sky-300' : undefined}>
                        {l.prontos} {l.prontos === 1 ? 'pronto' : 'prontos'} para enviar
                      </span>
                      {l.novos - l.prontos > 0 && ` · ${l.novos - l.prontos} ${l.novos - l.prontos === 1 ? 'barrado' : 'barrados'} pelas regras (veja em Ignorados)`}
                      {l.ilegiveis > 0 && ` · ${l.ilegiveis} que não consegui ler`}
                    </div>
                    {cheias && <div className="text-xs text-amber-300">Todas as páginas vieram cheias: a OLX deve ter mais. Para ler mais, aumente “Páginas lidas por lugar” em O que buscar.</div>}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** A mensagem que o anúncio pronto vai receber (uma das variações, a mesma a cada atualização da tela). */
function previaMensagem(l: Lead, cfg: Config, agora: number): string | null {
  const busca = cfg.buscas.find((b) => b.id === l.buscaId);
  const sorteio = sorteioFixo(l.id);
  const tpl = escolherTemplate(busca?.mensagens ?? [], cfg.mensagensPadrao, sorteio);
  return tpl ? renderizar(tpl, { titulo: l.titulo, cidade: (l.cidade.split(',')[0] ?? '').trim(), preco: l.preco, agora }, sorteio) : null;
}

function Resultados({ dados, mudarLead, buscarAgora }: { dados: Dados; mudarLead: (id: string, s: 'respondeu' | 'descartado' | 'fila') => void; buscarAgora: () => Promise<string> }) {
  const { resumo: r, leads, agora } = dados;
  const conta = useMemo(() => {
    const n = {} as Record<Visao, number>;
    for (const v of Object.keys(VISOES) as Visao[]) n[v] = leads.filter(VISOES[v].de).length;
    // fila, ignorados e erros chegam cortados (só os mais recentes); o total certo vem do resumo
    n.fila = r.porStatus.fila;
    n.ignorados = r.porStatus.ignorado;
    n.erros = r.porStatus.erro;
    n.todos = Object.values(r.porStatus).reduce((a, b) => a + b, 0);
    return n;
  }, [leads, r]);
  const [visao, setVisao] = useState<Visao>(() => (conta.enviadas > 0 ? 'enviadas' : conta.fila > 0 ? 'fila' : 'todos'));
  const cfg = dados.config;
  const [busca, setBusca] = useState('');
  const [limite, setLimite] = useState(100);
  const v = VISOES[visao];
  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return leads
      .filter(v.de)
      .filter((l) => !q || l.titulo.toLowerCase().includes(q) || l.cidade.toLowerCase().includes(q))
      .sort((a, b) => (v.porEnvio ? (b.enviadoEm ?? 0) - (a.enviadoEm ?? 0) : b.encontradoEm - a.encontradoEm));
  }, [leads, v, busca]);
  const escolher = (x: Visao) => {
    setVisao(x);
    setLimite(100);
  };

  return (
    <section className="space-y-4">
      {cfg.modoSimulado && (
        <div className="rounded-lg border border-sky-500/40 bg-sky-500/10 p-4">
          <button type="button" onClick={() => escolher('fila')} className="text-left font-medium text-sky-200 hover:underline">
            Ensaio: {conta.fila} {conta.fila === 1 ? 'anúncio pronto' : 'anúncios prontos'} para receber a mensagem
          </button>
        </div>
      )}
      <Placar dados={dados} buscarAgora={buscarAgora} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(
          [
            ['enviadas', '', 'pela sua conta da OLX'],
            ['responderam', 'text-emerald-300', r.taxaResposta == null ? 'taxa de resposta —' : `taxa de resposta ${Math.round(r.taxaResposta * 100)}%`],
            ['aguardando', 'text-amber-300', `o robô olha o chat por até ${dados.config.monitoramento.diasMonitorar} dias`],
            ['semResposta', 'text-zinc-300', 'passou do prazo ou você descartou'],
          ] as [Visao, string, string][]
        ).map(([x, cor, extra]) => (
          <Grande key={x} ativo={visao === x} numero={conta[x]} rotulo={VISOES[x].rotulo} cor={cor} extra={extra} onClick={() => escolher(x)} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {(['fila', 'ignorados', 'erros', 'todos'] as Visao[]).map((x) => (
          <button key={x} onClick={() => escolher(x)} className={cn('rounded-full border px-3 py-1', visao === x ? 'border-foreground' : 'border-border text-muted-foreground hover:text-foreground')}>
            {VISOES[x].rotulo} <span className="tabular-nums">{conta[x]}</span>
          </button>
        ))}
        <span className="ml-auto text-xs text-muted-foreground">
          Tempo mediano até responder: {r.medianaHorasAteResposta == null ? '—' : `${r.medianaHorasAteResposta.toFixed(1)} h`}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto font-medium">
          {v.rotulo} <span className="text-sm font-normal text-muted-foreground">({lista.length})</span>
        </h2>
        <label className="relative">
          <Search className="pointer-events-none absolute left-2 top-2.5 size-4 text-muted-foreground" />
          <input className={cn(campo, 'w-64 pl-8')} placeholder="Procurar por anúncio ou cidade" value={busca} onChange={(e) => { setBusca(e.target.value); setLimite(100); }} />
        </label>
        <Button size="sm" variant="outline" disabled={lista.length === 0} onClick={() => baixarPlanilha(lista, visao, agora)}>
          <FileSpreadsheet className="size-4" /> Baixar planilha
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
            <tr>
              <th className="whitespace-nowrap p-2">{v.porEnvio ? 'Enviada em' : 'Encontrado em'}</th>
              <th className="p-2">Anúncio</th>
              <th className="p-2">Preço</th>
              <th className="p-2">Cidade</th>
              <th className="p-2">Situação</th>
              <th className="p-2" />
            </tr>
          </thead>
          <tbody>
            {lista.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6 text-center text-muted-foreground">
                  {busca ? 'Nada com esse texto.' : v.porEnvio ? 'Nenhuma mensagem aqui ainda.' : 'Nada por aqui ainda. Diga o que buscar e deixe o Chrome com a extensão aberto.'}
                </td>
              </tr>
            )}
            {lista.slice(0, limite).map((l) => (
              <tr key={l.id} className={cn('border-t border-border align-top', l.status === 'respondeu' && 'bg-emerald-500/5')}>
                <td className="whitespace-nowrap p-2 tabular-nums">{dataHora(v.porEnvio ? l.enviadoEm : l.encontradoEm) || '—'}</td>
                <td className="max-w-sm p-2">
                  <a href={l.url} target="_blank" rel="noreferrer" className="inline-flex items-start gap-1 hover:underline">
                    {l.titulo} <ExternalLink className="mt-1 size-3 shrink-0 opacity-60" />
                  </a>
                  {l.mensagem && <div className="mt-1 text-xs text-muted-foreground">“{l.mensagem}”</div>}
                  {l.status === 'fila' && (() => {
                    const p = previaMensagem(l, cfg, agora);
                    return p ? <div className="mt-1 text-xs text-sky-300/80">Vai receber: “{p}”</div> : <div className="mt-1 text-xs text-amber-300">Sem mensagem configurada</div>;
                  })()}
                </td>
                <td className="whitespace-nowrap p-2 tabular-nums">{dinheiro(l.preco)}</td>
                <td className="p-2">{l.cidade}</td>
                <td className="p-2">
                  <span className={cn('inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-xs', l.status === 'enviado' && !l.real ? 'bg-sky-500/15 text-sky-300' : COR[l.status])}>{situacao(l, agora)}</span>
                  {!v.porEnvio && l.motivo && <div className="mt-1 text-xs text-muted-foreground">{l.motivo}</div>}
                  {v.porEnvio && l.status === 'descartado' && l.motivo && <div className="mt-1 text-xs text-muted-foreground">{l.motivo}</div>}
                </td>
                <td className="whitespace-nowrap p-2 text-right">
                  {l.real && l.enviadoEm != null && (
                    <a href={linkConversa(l.id)} target="_blank" rel="noreferrer" className={cn('mr-1 inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs', l.status === 'respondeu' ? 'border-emerald-500/50 text-emerald-300' : 'border-border')}>
                      <MessageCircle className="size-3" /> Conversa
                    </a>
                  )}
                  {l.status === 'enviado' && <Button size="sm" variant="outline" onClick={() => mudarLead(l.id, 'respondeu')}><Check className="size-3" /> Respondeu</Button>}{' '}
                  {(l.status === 'enviado' || l.status === 'fila') && <Button size="sm" variant="ghost" onClick={() => mudarLead(l.id, 'descartado')}>Descartar</Button>}
                  {(l.status === 'erro' || l.status === 'ignorado') && l.enviadoEm == null && <Button size="sm" variant="ghost" onClick={() => mudarLead(l.id, 'fila')}>Pôr na fila</Button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {lista.length > limite && (
        <Button variant="outline" onClick={() => setLimite((n) => n + 100)}>
          Mostrar mais ({lista.length - limite} restantes)
        </Button>
      )}
    </section>
  );
}

type Municipios = Record<string, string[]>;
let municipiosCache: Promise<Municipios> | null = null;
/** Lista do IBGE (public/olx/municipios.json, 84 KB), baixada uma vez só quando alguém abre o seletor. */
const carregarMunicipios = () => (municipiosCache ??= fetch('/olx/municipios.json').then((r) => (r.ok ? (r.json() as Promise<Municipios>) : {})));
const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const NOME_UF = new Map(UFS.map((u) => [u.uf, u.nome]));
const ORDEM_UF = new Map(UFS.map((u, i) => [u.uf, i]));
const OPCOES_UF: Opcao[] = UFS.map((u) => ({ valor: u.uf, rotulo: `${u.nome} (${u.uf.toUpperCase()})` }));
const chaveMun = (uf: string, nome: string) => `${uf}|${nome}`;
const OPCOES_MARCA: Opcao[] = MARCAS_CARRO.map((x) => ({ valor: x.slug, rotulo: x.nome }));
const chaveModelo = (marca: string, modelo: string) => `${marca}/${modelo}`;

/** Estados (um ou vários) e, se quiser, municípios desses estados — tudo em listas de marcar. */
function OndeBuscar({ m, mudar }: { m: FiltrosBusca; mudar: (p: Partial<FiltrosBusca>) => void }) {
  const [lista, setLista] = useState<Municipios | null>(null);
  useEffect(() => {
    let vivo = true;
    carregarMunicipios().then((l) => vivo && setLista(l));
    return () => {
      vivo = false;
    };
  }, []);
  const chaveUfs = m.ufs.join(',');
  const opcoesMun = useMemo(() => {
    const ufs = chaveUfs ? chaveUfs.split(',') : [];
    return ufs.flatMap((uf) =>
      [...(lista?.[uf] ?? [])]
        .sort((a, b) => a.localeCompare(b, 'pt-BR'))
        .map((nome) => ({ valor: chaveMun(uf, nome), rotulo: nome, grupo: ufs.length > 1 ? NOME_UF.get(uf) : undefined })),
    );
  }, [lista, chaveUfs]);

  const ufsMarcadas = new Set(m.ufs);
  const munMarcados = new Set(m.municipios.map((x) => chaveMun(x.uf, x.nome)));
  function trocarUf(uf: string) {
    if (ufsMarcadas.has(uf)) return mudar({ ufs: m.ufs.filter((x) => x !== uf), municipios: m.municipios.filter((x) => x.uf !== uf) });
    mudar({ ufs: [...m.ufs, uf].sort((a, b) => (ORDEM_UF.get(a) ?? 99) - (ORDEM_UF.get(b) ?? 99)) });
  }
  function trocarMun(chave: string) {
    const [uf, ...resto] = chave.split('|');
    const nome = resto.join('|');
    mudar({ municipios: munMarcados.has(chave) ? m.municipios.filter((x) => chaveMun(x.uf, x.nome) !== chave) : [...m.municipios, { uf, nome }] });
  }

  const resumoUfs =
    m.ufs.length === 0
      ? 'Brasil inteiro (nenhum estado marcado)'
      : m.ufs.length <= 2
        ? m.ufs.map((u) => NOME_UF.get(u) ?? u.toUpperCase()).join(' e ')
        : `${m.ufs.length} estados: ${m.ufs.map((u) => u.toUpperCase()).join(', ')}`;
  const inteiras = m.municipios.length > 0 ? ufsInteiras(m) : [];
  const resumoMun =
    m.municipios.length === 0
      ? m.ufs.length === 1
        ? 'Estado inteiro (toque para escolher cidades)'
        : 'Estados inteiros (toque para escolher cidades)'
      : `${m.municipios.length} ${m.municipios.length === 1 ? 'município marcado' : 'municípios marcados'}`;

  return (
    <div className="space-y-3 rounded-md bg-muted/30 p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Rotulo
          texto="Estados"
          info={[
            'Marque um ou mais estados. Sem nenhum marcado, o robô busca no Brasil inteiro.',
            'Para buscar só em algumas cidades, abra a lista de municípios ao lado: ela mostra só as cidades dos estados marcados. Estado marcado sem nenhum município é buscado inteiro.',
          ]}
        >
          <ListaMarcar resumo={resumoUfs} opcoes={OPCOES_UF} marcados={ufsMarcadas} alternar={trocarUf} limpar={() => mudar({ ufs: [], municipios: [] })} />
        </Rotulo>
        <Rotulo
          texto="Municípios (opcional)"
          info={[
            'A lista mostra só as cidades dos estados marcados. Marque quantas quiser: o robô busca direto em cada uma na OLX.',
            'Estado marcado sem nenhum município é buscado inteiro. O campo no topo da lista serve só para achar a cidade mais rápido.',
          ]}
          dica={inteiras.length > 0 ? `Estado inteiro: ${inteiras.map((u) => u.toUpperCase()).join(', ')}. Nos outros, só os municípios marcados.` : undefined}
        >
          <ListaMarcar
            resumo={resumoMun}
            opcoes={opcoesMun}
            marcados={munMarcados}
            alternar={trocarMun}
            limpar={() => mudar({ municipios: [] })}
            filtro="Achar na lista…"
            bloqueio={m.ufs.length === 0 ? 'Marque o estado primeiro' : !lista ? 'Carregando a lista de municípios…' : null}
          />
        </Rotulo>
      </div>
      <Chips
        itens={m.municipios.map((x) => ({ chave: chaveMun(x.uf, x.nome), rotulo: m.ufs.length > 1 ? `${x.nome} (${x.uf.toUpperCase()})` : x.nome }))}
        tirar={trocarMun}
      />
    </div>
  );
}

/** Categoria e o que buscar nela: marca e modelo (carros), venda ou aluguel e tipo (imóveis), palavra-chave. */
function OQueBuscar({ m, mudar }: { m: FiltrosBusca; mudar: (p: Partial<FiltrosBusca>) => void }) {
  const carros = m.categoria === 'carros';
  const marcasMarcadas = new Set(m.marcas);
  const modelosMarcados = new Set(m.modelos.map((x) => chaveModelo(x.marca, x.modelo)));
  const comLista = m.marcas.map(marcaPorSlug).filter((x): x is NonNullable<typeof x> => x != null && x.modelos.length > 0);
  const semLista = m.marcas.map(marcaPorSlug).filter((x) => x != null && x.modelos.length === 0).map((x) => x!.nome);
  const opcoesModelo: Opcao[] = comLista.flatMap((x) => x.modelos.map((o) => ({ valor: chaveModelo(x.slug, o.slug), rotulo: o.nome, grupo: comLista.length > 1 ? x.nome : undefined })));

  function trocarMarca(slug: string) {
    if (marcasMarcadas.has(slug)) return mudar({ marcas: m.marcas.filter((x) => x !== slug), modelos: m.modelos.filter((x) => x.marca !== slug) });
    if (m.marcas.length >= MAX_MARCAS) return;
    mudar({ marcas: [...m.marcas, slug] });
  }
  function trocarModelo(chave: string) {
    const [marca, modelo] = chave.split('/');
    if (modelosMarcados.has(chave)) return mudar({ modelos: m.modelos.filter((x) => chaveModelo(x.marca, x.modelo) !== chave) });
    if (m.modelos.length >= MAX_MODELOS) return;
    mudar({ modelos: [...m.modelos, { marca, modelo }] });
  }
  const resumoMarcas =
    m.marcas.length === 0 ? 'Todas as marcas' : m.marcas.length <= 3 ? m.marcas.map((s) => marcaPorSlug(s)?.nome ?? s).join(', ') : `${m.marcas.length} marcas`;
  const resumoModelos = m.modelos.length === 0 ? 'Todos os modelos' : `${m.modelos.length} ${m.modelos.length === 1 ? 'modelo marcado' : 'modelos marcados'}`;

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Rotulo texto="Categoria">
        <select className={campo} value={m.categoria} onChange={(e) => mudar({ categoria: e.target.value as CategoriaOlx, marcas: [], modelos: [] })}>
          {Object.entries(CATEGORIAS).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}
        </select>
      </Rotulo>

      {carros && (
        <>
          <Rotulo
            texto="Marcas"
            dica={m.marcas.length >= MAX_MARCAS ? `Limite de ${MAX_MARCAS} marcas por busca.` : undefined}
            info={[
              'Marque uma ou mais marcas. Sem nenhuma marcada, vale qualquer marca.',
              'Para escolher modelos, abra a lista de modelos ao lado: ela mostra só os modelos das marcas marcadas. Marca marcada sem nenhum modelo é buscada inteira.',
            ]}
          >
            <ListaMarcar resumo={resumoMarcas} opcoes={OPCOES_MARCA} marcados={marcasMarcadas} alternar={trocarMarca} limpar={() => mudar({ marcas: [], modelos: [] })} filtro="Achar a marca…" />
          </Rotulo>
          <Rotulo
            texto="Modelos (opcional)"
            dica={
              m.modelos.length >= MAX_MODELOS
                ? `Limite de ${MAX_MODELOS} modelos por busca.`
                : semLista.length > 0
                  ? `${semLista.join(', ')}: sem lista de modelos aqui; vai a marca inteira. Para um modelo, escreva em Palavra-chave.`
                  : undefined
            }
            info={[
              'A lista mostra os modelos das marcas marcadas. Marque quantos quiser; marca sem nenhum modelo marcado é buscada inteira.',
              'Cada modelo é uma busca à parte na OLX, em cada lugar. Muitos modelos com muitos lugares fazem o robô revezar entre as rodadas, então ele demora mais para passar por todos.',
            ]}
          >
            <ListaMarcar
              resumo={resumoModelos}
              opcoes={opcoesModelo}
              marcados={modelosMarcados}
              alternar={trocarModelo}
              limpar={() => mudar({ modelos: [] })}
              filtro="Achar o modelo…"
              bloqueio={m.marcas.length === 0 ? 'Marque a marca primeiro' : comLista.length === 0 ? 'Sem lista de modelos para essa marca' : null}
            />
          </Rotulo>
          {m.modelos.length > 0 && (
            <div className="sm:col-span-3">
              <Chips
                itens={m.modelos.map((x) => ({ chave: chaveModelo(x.marca, x.modelo), rotulo: `${marcaPorSlug(x.marca)?.nome ?? x.marca} ${marcaPorSlug(x.marca)?.modelos.find((o) => o.slug === x.modelo)?.nome ?? x.modelo}` }))}
                tirar={trocarModelo}
              />
            </div>
          )}
        </>
      )}

      {m.categoria === 'imoveis' && (
        <>
          <Rotulo texto="Negócio">
            <div className="flex gap-1">
              {(Object.keys(NEGOCIOS) as (keyof typeof NEGOCIOS)[]).map((n) => (
                <button key={n} onClick={() => mudar({ negocio: n })} className={cn('h-9 flex-1 rounded-md border text-sm', m.negocio === n ? 'border-foreground bg-foreground text-background' : 'border-border')}>
                  {NEGOCIOS[n]}
                </button>
              ))}
            </div>
          </Rotulo>
          <Rotulo texto="Tipo">
            <select className={campo} value={m.tipoImovel} onChange={(e) => mudar({ tipoImovel: e.target.value as FiltrosBusca['tipoImovel'] })}>
              {Object.entries(TIPOS_IMOVEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Rotulo>
        </>
      )}

      <Rotulo
        texto={m.categoria === 'todas' ? 'O que buscar' : 'Palavra-chave (opcional)'}
        dica={
          m.categoria === 'todas'
            ? m.termo.trim()
              ? 'O que você digitaria na busca da OLX.'
              : 'Em todas as categorias, escreva o produto (ex.: celular, computador…): sem isso a busca traz de tudo.'
            : m.categoria === 'imoveis'
              ? 'Ex.: frente mar, piscina, nome do bairro.'
              : carros && m.marcas.length > 1
                ? 'Vale para todas as marcas marcadas. Ex.: 4x4, diesel, automático.'
                : 'Ex.: 4x4, diesel, automático.'
        }
      >
        <input className={campo} value={m.termo} onChange={(e) => mudar({ termo: e.target.value })} />
      </Rotulo>
    </div>
  );
}

function Buscas({ cfg, mexer }: { cfg: Config; mexer: (f: (c: Config) => Config) => void }) {
  const nova = (): Busca => ({
    id: `busca${Date.now().toString(36)}`,
    nome: nomeAutomatico(filtrosVazios()),
    ativa: true,
    montada: filtrosVazios(),
    url: '',
    urls: [],
    maxPaginas: 2,
    regras: { ...REGRAS_VAZIAS, apenasParticular: true, idadeMaxDias: 7 },
    mensagens: [],
  });
  const editar = (i: number, f: (b: Busca) => Busca) => mexer((c) => ({ ...c, buscas: c.buscas.map((b, j) => (j === i ? f(b) : b)) }));
  const regra = (i: number, p: Partial<Busca['regras']>) => editar(i, (x) => ({ ...x, regras: { ...x.regras, ...p } }));
  // Enquanto o nome é o automático (ou está vazio), ele acompanha os campos; escrito à mão, fica.
  const filtro = (i: number, p: Partial<FiltrosBusca>) =>
    editar(i, (x) => {
      if (!x.montada) return x;
      const montada = { ...x.montada, ...p };
      const automatico = !x.nome.trim() || x.nome === 'Nova busca' || x.nome === nomeAutomatico(x.montada);
      return { ...x, montada, nome: automatico ? nomeAutomatico(montada) : x.nome };
    });

  return (
    <section className="space-y-4">
      <p className={texto}>
        Cada busca diz ao robô o que procurar. Ele lê as primeiras páginas da OLX (as mais recentes primeiro), separa o que atende a tudo que você marcou e põe na fila de mensagens.
        O que não atende fica em “Ignorado”, com o motivo.
      </p>
      {cfg.buscas.map((b, i) => {
        const m = b.montada;
        const urls = m ? montarUrlsBusca(m, b.regras) : b.url ? [b.url] : [];
        const veiculo = !m || CATEGORIAS[m.categoria].temAno;
        return (
          <div key={b.id} className="space-y-4 rounded-lg border border-border p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex w-full max-w-sm items-center gap-1">
                <Input
                  value={b.nome}
                  aria-label="Nome da busca"
                  placeholder={m ? nomeAutomatico(m) : 'Nome da busca'}
                  onChange={(e) => editar(i, (x) => ({ ...x, nome: e.target.value }))}
                  onBlur={() => editar(i, (x) => (x.nome.trim() ? x : { ...x, nome: x.montada ? nomeAutomatico(x.montada) : `Busca ${i + 1}` }))}
                />
                <Explica
                  partes={[
                    'O nome é só para você achar a busca nos resultados e na planilha; o vendedor não vê.',
                    'Enquanto você não escreve outro, ele se monta sozinho com o que você marcou (o que buscar e onde) e muda junto com os campos. Escreveu um nome seu, ele fica.',
                  ]}
                />
              </div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={b.ativa} onChange={(e) => editar(i, (x) => ({ ...x, ativa: e.target.checked }))} /> Ativa</label>
              <Button size="sm" variant="ghost" className="ml-auto text-red-300" onClick={() => window.confirm(`Remover a busca “${b.nome}”?`) && mexer((c) => ({ ...c, buscas: c.buscas.filter((_, j) => j !== i) }))}><Trash2 className="size-4" /> Remover</Button>
            </div>
            {m && <p className="text-xs text-muted-foreground">{descreverBusca(m, b.regras)}</p>}

            {m ? (
              <>
                <OQueBuscar m={m} mudar={(p) => filtro(i, p)} />
                <OndeBuscar m={m} mudar={(p) => filtro(i, p)} />
              </>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <Rotulo texto="Endereço da busca na OLX" dica={b.url && !/^https:\/\/([a-z0-9-]+\.)*olx\.com\.br\//i.test(b.url) ? 'Precisa ser um endereço da olx.com.br, senão a busca é descartada ao salvar.' : 'Faça a busca no site da OLX com os filtros que quiser e cole aqui o endereço da página.'}>
                    <input className={campo} value={b.url} placeholder="https://www.olx.com.br/autos-e-pecas/…" onChange={(e) => editar(i, (x) => ({ ...x, url: e.target.value }))} />
                  </Rotulo>
                </div>
                <Rotulo
                  texto="Só estas cidades"
                  info={['Escreva o nome de uma cidade e toque em Adicionar (ou aperte Enter); repita para pôr outras.', 'O robô só manda mensagem para anúncios dessas cidades. Sem nenhuma, vale qualquer cidade da página colada.']}
                >
                  <Etiquetas valor={b.regras.cidades} onChange={(v) => regra(i, { cidades: v })} placeholder="Ex.: Joinville" max={40} />
                </Rotulo>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Rotulo texto="Valor de (R$)"><Numero valor={b.regras.precoMin} onChange={(n) => regra(i, { precoMin: n })} /></Rotulo>
              <Rotulo texto="Valor até (R$)"><Numero valor={b.regras.precoMax} onChange={(n) => regra(i, { precoMax: n })} /></Rotulo>
              {veiculo && (
                <>
                  <div className="sm:col-span-2">
                    <FaixaLivre titulo="Ano" qualquer="Qualquer ano" vazio={b.regras.anoMin == null && b.regras.anoMax == null} limpar={() => regra(i, { anoMin: null, anoMax: null })}>
                      <div className="grid grid-cols-2 gap-2">
                        <Numero valor={b.regras.anoMin} onChange={(n) => regra(i, { anoMin: n })} placeholder="de (ex.: 2018)" aria-label="Ano de" />
                        <Numero valor={b.regras.anoMax} onChange={(n) => regra(i, { anoMax: n })} placeholder="até (ex.: 2024)" aria-label="Ano até" />
                      </div>
                    </FaixaLivre>
                  </div>
                  <FaixaLivre titulo="Km até" qualquer="Qualquer km" vazio={b.regras.kmMax == null} limpar={() => regra(i, { kmMax: null })}>
                    <Numero valor={b.regras.kmMax} onChange={(n) => regra(i, { kmMax: n })} placeholder="Ex.: 100000" aria-label="Km até" />
                  </FaixaLivre>
                </>
              )}
              <FaixaLivre titulo="Publicado há até" qualquer="Qualquer data" vazio={b.regras.idadeMaxDias == null} limpar={() => regra(i, { idadeMaxDias: null })}>
                <div className="relative">
                  <Numero valor={b.regras.idadeMaxDias} onChange={(n) => regra(i, { idadeMaxDias: n })} min={1} max={365} placeholder="ex.: 7" aria-label="Publicado há até quantos dias" />
                  <span className="pointer-events-none absolute right-7 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">dias</span>
                </div>
              </FaixaLivre>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Rotulo
                texto="Título precisa ter"
                info={[
                  'Escreva uma palavra e toque em Adicionar (ou aperte Enter). Ela vira uma etiqueta logo abaixo; repita para pôr outras. Para tirar, toque no × da etiqueta.',
                  'O robô só manda mensagem se o título do anúncio tiver todas as palavras daqui. Maiúscula e acento não fazem diferença.',
                  veiculo ? 'Ex.: com “4x4” e “diesel”, só entram anúncios que tenham as duas no título.' : 'Ex.: com “suíte” e “garagem”, só entram anúncios que tenham as duas no título.',
                  'Sem nenhuma palavra, qualquer título serve.',
                ]}
              >
                <Etiquetas valor={b.regras.palavrasObrigatorias} onChange={(v) => regra(i, { palavrasObrigatorias: v })} placeholder={veiculo ? 'Ex.: 4x4' : 'Ex.: suíte'} max={20} />
              </Rotulo>
              <Rotulo
                texto="Título não pode ter"
                info={[
                  'Escreva uma palavra e toque em Adicionar (ou aperte Enter). Ela vira uma etiqueta logo abaixo; repita para pôr outras. Para tirar, toque no × da etiqueta.',
                  'Se o título tiver qualquer uma dessas palavras, o robô pula o anúncio e não manda mensagem. Ele aparece em Resultados como “Ignorado”, com o motivo. Maiúscula e acento não fazem diferença.',
                  veiculo ? 'Ex.: leilão, sinistro, batido.' : 'Ex.: permuta, financiado.',
                ]}
              >
                <Etiquetas valor={b.regras.palavrasProibidas} onChange={(v) => regra(i, { palavrasProibidas: v })} placeholder={veiculo ? 'Ex.: leilão' : 'Ex.: permuta'} max={40} />
              </Rotulo>
            </div>
            <div className="flex flex-wrap items-center gap-5 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={b.regras.apenasParticular} onChange={(e) => regra(i, { apenasParticular: e.target.checked })} /> Só vendedor particular</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={b.regras.ignorarPatrocinados} onChange={(e) => regra(i, { ignorarPatrocinados: e.target.checked })} /> Ignorar patrocinados</label>
              <div className="flex items-center gap-2">
                <span>Páginas lidas por lugar</span>
                <Explica
                  partes={[
                    `A cada ${cfg.monitoramento.buscarACadaMin} min (dá para mudar na aba Mensagem e horários) o robô abre esta busca na OLX e lê as primeiras páginas, começando pelos anúncios mais novos. Cada página tem uns 50 anúncios.`,
                    'Com 1, ele lê só a primeira página de cada lugar (os 50 mais novos). Com 2, as duas primeiras (uns 100). Como a busca se repete o dia todo, 1 ou 2 já pegam o que entrou de novo; mais páginas só trazem anúncios mais antigos.',
                    `“Lugar” é cada estado ou município marcado. O robô lê no máximo ${MAX_PAGINAS_RODADA} páginas por vez: com muitos lugares, ele lê uma parte em cada rodada e reveza, até passar por todos.`,
                  ]}
                />
                <input
                  type="number"
                  min={1}
                  max={5}
                  aria-label="Páginas lidas por lugar"
                  className="h-8 w-16 rounded-md border border-border bg-background px-2"
                  value={b.maxPaginas}
                  onChange={(e) => editar(i, (x) => ({ ...x, maxPaginas: Math.min(5, Math.max(1, Number(e.target.value) || 1)) }))}
                />
              </div>
            </div>
            <Rotulo
              texto="Mensagem própria desta busca (opcional)"
              info={[
                'É a primeira mensagem que o robô manda para o vendedor de cada anúncio desta busca que passou nos filtros. Serve quando esta busca pede um recado diferente do padrão (ex.: uma busca de imóveis e outra de carros).',
                'Escreva o mesmo recado de jeitos diferentes, uma variação em cada caixa. A cada envio o robô sorteia uma delas. Assim as mensagens não saem todas iguais, e mensagem igual repetida em massa é justamente o que a OLX trata como spam. Quanto mais variações, melhor; o limite é 10.',
                'Use {titulo}, {cidade} e {preco} para puxar os dados do anúncio, e [Olá|Oi|Bom dia] para o robô sortear uma das palavras. “Bom dia” vira “Boa tarde” depois do meio-dia, sozinho.',
                'Sem nenhuma variação aqui, esta busca usa a mensagem padrão da aba Mensagem e horários.',
              ]}
            >
              <Variacoes
                valor={b.mensagens}
                minimo={0}
                exemplo={m?.categoria === 'imoveis' ? EXEMPLO.imoveis : m?.categoria === 'todas' ? EXEMPLO.produto : EXEMPLO.carros}
                onChange={(v) => editar(i, (x) => ({ ...x, mensagens: v }))}
                vazio={<p className="text-xs text-muted-foreground">Esta busca usa a mensagem padrão, que fica na aba Mensagem e horários.</p>}
              />
            </Rotulo>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="flex flex-wrap items-center gap-3">
                <Explica
                  partes={
                    m
                      ? [
                          'Ver esta busca na OLX: abre no seu navegador a mesma página que o robô vai ler, com os filtros que você marcou. Serve para conferir se os anúncios são os que você quer.',
                          'Prefiro colar o endereço da OLX: para quando você quer um filtro que não existe aqui (cor, câmbio, combustível, bairro…). Você faz a busca no site da OLX, copia o endereço da página e cola aqui; o robô passa a ler aquela página. Valor, ano, km, título e vendedor particular continuam valendo.',
                        ]
                      : [
                          'Ver esta busca na OLX: abre a página que você colou, para conferir.',
                          'Voltar a montar pelos campos: troca o endereço colado pelos campos de categoria, marca, estado e município. A busca recomeça do zero nesses campos.',
                        ]
                  }
                />
                {urls.length > 1 && <span>Ver na OLX:</span>}
                {urls.slice(0, 10).map((u) => (
                  <a key={u} href={u} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline">
                    {urls.length === 1 ? 'Ver esta busca na OLX' : rotuloEndereco(u, m)} <ExternalLink className="size-3" />
                  </a>
                ))}
                {urls.length > 10 && <span>e mais {urls.length - 10}</span>}
                {urls.length > porRodada(b.maxPaginas) && <span>· {urls.length} endereços: o robô lê {porRodada(b.maxPaginas)} por rodada e reveza</span>}
              </span>
              <button className="underline" onClick={() => editar(i, (x) => (x.montada ? { ...x, url: montarUrlsBusca(x.montada, x.regras)[0], montada: null } : { ...x, montada: filtrosVazios() }))}>
                {m ? 'Prefiro colar o endereço da OLX' : 'Voltar a montar pelos campos'}
              </button>
            </div>
          </div>
        );
      })}
      <Button variant="outline" onClick={() => mexer((c) => ({ ...c, buscas: [...c.buscas, nova()] }))}><Plus className="size-4" /> Nova busca</Button>
    </section>
  );
}

function MensagemRitmo({ cfg, prontos, mexer, salvarAgora }: { cfg: Config; prontos: number; mexer: (f: (c: Config) => Config) => void; salvarAgora: (c: Config) => void }) {
  const r = cfg.ritmo;
  const setR = (p: Partial<Config['ritmo']>) => mexer((c) => ({ ...c, ritmo: { ...c.ritmo, ...p } }));

  function trocarModo(simulado: boolean) {
    const para = prontos === 0 ? 'para os anúncios novos que passarem nas suas regras (agora nenhum está pronto)' : `para ${prontos === 1 ? 'o anúncio pronto' : `os ${prontos} anúncios prontos`} e para os novos que aparecerem`;
    const aviso = `Ligar o envio: a extensão vai mandar a mensagem pela conta da OLX logada no seu Chrome ${para}, um por um, no ritmo configurado (até ${r.maxPorDia} por dia). Continuar?`;
    if (!simulado && !window.confirm(aviso)) return;
    const n = { ...cfg, modoSimulado: simulado };
    mexer(() => n);
    salvarAgora(n);
  }

  return (
    <section className="space-y-6">
      <div className="space-y-3 rounded-lg border border-border p-4">
        <h2 className="flex items-center gap-1 font-medium">
          Mensagem padrão
          <Explica
            partes={[
              'É a primeira mensagem que o robô manda para o vendedor, em toda busca que não tiver mensagem própria.',
              'Escreva o mesmo recado de jeitos diferentes, uma variação em cada caixa. A cada envio o robô sorteia uma delas. Assim as mensagens não saem todas iguais, e mensagem igual repetida em massa é justamente o que a OLX trata como spam. Quanto mais variações, melhor; o limite é 10.',
            ]}
          />
        </h2>
        <p className={texto}>
          Use {'{titulo}'}, {'{cidade}'} e {'{preco}'} para puxar os dados do anúncio e [Olá|Oi|Bom dia] para o robô sortear uma das palavras. “Bom dia” vira “Boa tarde” depois
          do meio-dia, sozinho. Mensagem curta e sem link responde mais e chama menos atenção.
        </p>
        <Variacoes valor={cfg.mensagensPadrao.length > 0 ? cfg.mensagensPadrao : ['']} minimo={1} exemplo={EXEMPLO.carros} onChange={(v) => mexer((c) => ({ ...c, mensagensPadrao: v }))} />
      </div>

      <div className="space-y-3 rounded-lg border border-border p-4">
        <h2 className="font-medium">Dias e horários de envio</h2>
        <p className={texto}>
          O robô só trabalha em horário de gente: entre {HORA_HUMANA_INICIO}h e {HORA_HUMANA_FIM}h (Brasília), nos dias marcados. Fora disso ele não busca, não envia e não olha o chat; o que aparecer
          fica para o dia seguinte. Dá para encurtar a janela, mas não passar dela.
        </p>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Rotulo texto="Começa às">
            <select className={campo} value={r.horaInicio} onChange={(e) => setR({ horaInicio: Number(e.target.value) })}>
              {horas(HORA_HUMANA_INICIO, HORA_HUMANA_FIM - 1).map((h) => <option key={h} value={h}>{h}h</option>)}
            </select>
          </Rotulo>
          <Rotulo texto="Para às">
            <select className={campo} value={r.horaFim} onChange={(e) => setR({ horaFim: Number(e.target.value) })}>
              {horas(HORA_HUMANA_INICIO + 1, HORA_HUMANA_FIM).map((h) => <option key={h} value={h}>{h}h</option>)}
            </select>
          </Rotulo>
          <Rotulo texto="Máx. por dia"><Numero valor={r.maxPorDia} onChange={(n) => setR({ maxPorDia: n ?? 0 })} min={0} max={60} /></Rotulo>
          <Rotulo texto="Máx. por hora"><Numero valor={r.maxPorHora} onChange={(n) => setR({ maxPorHora: n ?? 0 })} min={0} max={12} /></Rotulo>
          <Rotulo texto="Intervalo mín. (s)"><Numero valor={r.intervaloMinSeg} onChange={(n) => setR({ intervaloMinSeg: n ?? 240 })} min={30} /></Rotulo>
          <Rotulo texto="Intervalo máx. (s)"><Numero valor={r.intervaloMaxSeg} onChange={(n) => setR({ intervaloMaxSeg: n ?? 900 })} min={30} /></Rotulo>
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          {DIAS.map((d, i) => (
            <label key={d} className="flex items-center gap-1.5">
              <input type="checkbox" checked={r.diasSemana.includes(i)} onChange={(e) => setR({ diasSemana: e.target.checked ? [...r.diasSemana, i].sort() : r.diasSemana.filter((x) => x !== i) })} /> {d}
            </label>
          ))}
        </div>
        <p className={texto}>O intervalo entre dois envios é sorteado entre o mínimo e o máximo. Mais de 20 por dia aumenta o risco de a OLX limitar a conta.</p>
      </div>

      <div className="space-y-3 rounded-lg border border-border p-4">
        <h2 className="font-medium">Depois do envio</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Rotulo texto="Acompanhar por quantos dias" dica="Passado esse prazo sem resposta, o anúncio vira “descartado” e o robô para de olhar.">
            <Numero valor={cfg.monitoramento.diasMonitorar} onChange={(n) => mexer((c) => ({ ...c, monitoramento: { ...c.monitoramento, diasMonitorar: n ?? 7 } }))} min={1} max={90} />
          </Rotulo>
          <Rotulo texto="Olhar o chat a cada (min)"><Numero valor={cfg.monitoramento.verificarACadaMin} onChange={(n) => mexer((c) => ({ ...c, monitoramento: { ...c.monitoramento, verificarACadaMin: n ?? 30 } }))} min={10} max={720} /></Rotulo>
          <Rotulo texto="Refazer as buscas a cada (min)"><Numero valor={cfg.monitoramento.buscarACadaMin} onChange={(n) => mexer((c) => ({ ...c, monitoramento: { ...c.monitoramento, buscarACadaMin: n ?? 60 } }))} min={15} max={1440} /></Rotulo>
        </div>
      </div>

      <div className={cn('space-y-2 rounded-lg border p-4', cfg.modoSimulado ? 'border-sky-500/40' : 'border-red-500/50')}>
        <h2 className="font-medium">Modo de envio</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant={cfg.modoSimulado ? 'default' : 'outline'} onClick={() => trocarModo(true)}>Ensaio (mapeia, não envia)</Button>
          <Button variant={!cfg.modoSimulado ? 'destructive' : 'outline'} onClick={() => trocarModo(false)}>Enviar</Button>
        </div>
      </div>
    </section>
  );
}

/** O zip para carregar no modo do desenvolvedor: o único caminho até a loja aprovar, depois a alternativa. */
function InstalacaoManual({ email }: { email: string }) {
  return (
    <>
      <a href={ARQUIVO_EXTENSAO} download className="inline-flex items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background">
        <Download className="size-4" /> Baixar a extensão (versão {VERSAO_ATUAL_EXTENSAO})
      </a>
      <ol className="list-decimal space-y-1.5 pl-5 text-sm">
        <li className="text-justify hyphens-auto">
          Abra o arquivo baixado (no Mac, dois cliques no .zip, na pasta Downloads): sai uma pasta <strong>prospeccao-olx</strong>. Mova essa pasta para um lugar que você não vá
          apagar, como Documentos.
        </li>
        <li>No Chrome, abra <code className="rounded bg-muted px-1">chrome://extensions</code> e ligue o <strong>Modo do desenvolvedor</strong>, no canto de cima.</li>
        <li>Clique em <strong>Carregar sem compactação</strong> e escolha a pasta <strong>prospeccao-olx</strong>.</li>
        <li className="text-justify hyphens-auto">
          Recarregue esta página no mesmo Chrome: a extensão entra sozinha nesta conta ({email}) e o aviso amarelo some em até 1 minuto. Se não entrar, clique no ícone dela na barra
          (peça de quebra-cabeça) e entre com o mesmo e-mail e a senha deste painel.
        </li>
        <li>Entre na sua conta da OLX nesse mesmo Chrome.</li>
      </ol>
    </>
  );
}

function Extensao({ dados, viva }: { dados: Dados; viva: boolean }) {
  const { estado, cliente } = dados;
  return (
    <section className="max-w-3xl space-y-4 rounded-lg border border-border p-4">
      <h2 className="font-medium">Extensão do Chrome</h2>
      {LOJA_EXTENSAO ? (
        <>
          <a href={LOJA_EXTENSAO} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background">
            <Download className="size-4" /> Instalar pela Chrome Web Store
          </a>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm">
            <li>Na página da loja, clique em <strong>Usar no Chrome</strong> e confirme. O Chrome atualiza a extensão sozinho daí em diante.</li>
            <li>Recarregue esta página no mesmo Chrome: a extensão entra sozinha nesta conta ({cliente.email}).</li>
            <li>Entre na sua conta da OLX nesse mesmo Chrome.</li>
          </ol>
          <details className="text-sm text-muted-foreground">
            <summary className="cursor-pointer">Instalação manual, sem a loja</summary>
            <div className="mt-3 space-y-3">
              <InstalacaoManual email={cliente.email} />
            </div>
          </details>
        </>
      ) : (
        <InstalacaoManual email={cliente.email} />
      )}
      <details className="text-sm">
        <summary className="cursor-pointer font-medium">No celular Android (Vivaldi)</summary>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5">
          <li>Instale o <strong>Vivaldi</strong> pela Play Store.</li>
          <li>No menu do Vivaldi, ligue <strong>Versão para computador</strong> (Desktop site).</li>
          <li>Abra este painel no Vivaldi, baixe a extensão e extraia o .zip no app Arquivos: sai a pasta <strong>prospeccao-olx</strong>.</li>
          <li>
            Abra <code className="rounded bg-muted px-1">vivaldi://extensions</code>, ligue o <strong>Modo do desenvolvedor</strong>, toque em <strong>Carregar sem compactação</strong> e
            escolha a pasta <strong>prospeccao-olx</strong>.
          </li>
          <li>Recarregue este painel no Vivaldi. Se a extensão não entrar sozinha, toque no ícone dela e entre com o e-mail e a senha deste painel.</li>
          <li>Entre na sua conta da OLX no Vivaldi.</li>
          <li>Deixe o celular na tomada, com o Vivaldi aberto na tela e sem economia de bateria para ele.</li>
        </ol>
      </details>
      <div className="grid gap-2 rounded-md bg-muted/40 p-3 text-sm sm:grid-cols-3">
        <div>Pareada: <strong>{cliente.extensaoPareada ? 'sim' : 'ainda não'}</strong></div>
        <div>Última conversa: <strong>{estado.extensaoVistaEm ? quando(estado.extensaoVistaEm) : 'nunca'}</strong> {viva && <span className="text-emerald-300">(ligada)</span>}</div>
        <div>Versão instalada: <strong>{estado.extensaoVersao ?? '—'}</strong></div>
      </div>
    </section>
  );
}

function AvisosTelegram({ dados, api, recarregar }: { dados: Dados; api: (c: string) => string; recarregar: () => void }) {
  const t = dados.cliente.telegram;
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  if (!t.disponivel) {
    return dados.cliente.papel === 'admin' ? (
      <section className="space-y-2 rounded-lg border border-border p-4">
        <h2 className="font-medium">Avisos no Telegram</h2>
        <p className={texto}>O bot de avisos ainda não foi configurado. Configure em Clientes, no bloco “Bot de avisos no Telegram”; depois disso este bloco aparece para todos os clientes.</p>
      </section>
    ) : null;
  }

  async function acao(a: 'testar' | 'desligar') {
    const r = await fetch(api('avisos'), { method: 'POST', headers: CAB, body: JSON.stringify({ acao: a }) });
    const j = (await r.json().catch(() => ({}))) as { erro?: string };
    setMsg(r.ok ? { ok: true, t: a === 'testar' ? 'Mandei. Confira o Telegram.' : 'Desliguei os avisos.' } : { ok: false, t: j.erro ?? 'Não deu certo. Tente de novo.' });
    recarregar();
  }

  return (
    <section className="space-y-3 rounded-lg border border-border p-4">
      <h2 className="flex items-center gap-2 font-medium"><Bell className="size-4" /> Avisos no Telegram</h2>
      {t.ligado ? (
        <>
          <p className={texto}>
            Ligado no Telegram de <strong className="text-foreground">{t.nome}</strong>. Quando um vendedor responder, o aviso chega na hora com o botão para abrir a conversa na OLX. Se o
            robô parar por causa da OLX (bloqueio, verificação ou conta deslogada), o aviso também chega.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => acao('testar')}><Bell className="size-4" /> Mandar um aviso de teste</Button>
            <Button variant="ghost" onClick={() => window.confirm('Desligar os avisos no Telegram?') && acao('desligar')}>Desligar</Button>
          </div>
        </>
      ) : (
        <>
          <p className={texto}>Receba no Telegram, na hora, o aviso de cada vendedor que respondeu, com o botão para abrir a conversa na OLX.</p>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>Toque no botão abaixo. No celular abre o Telegram; no computador, o Telegram Web ou o aplicativo.</li>
            <li>Na conversa com @{t.bot}, toque em <strong>Começar</strong> (ou Start).</li>
            <li>Chega uma mensagem de confirmação e este bloco muda para “Ligado”.</li>
          </ol>
          {t.link && (
            <a href={t.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background">
              <Bell className="size-4" /> Ligar os avisos no Telegram
            </a>
          )}
          <p className="text-xs text-muted-foreground">O link vale por 2 horas e só liga a sua conta.</p>
        </>
      )}
      {msg && <p className={cn('text-sm', msg.ok ? 'text-emerald-300' : 'text-red-300')}>{msg.t}</p>}
    </section>
  );
}

function Conta({ dados, proprio, api, recarregar }: { dados: Dados; proprio: boolean; api: (c: string) => string; recarregar: () => void }) {
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const { cliente } = dados;

  async function trocar() {
    const r = await fetch('/olx/api/senha', { method: 'POST', headers: CAB, body: JSON.stringify({ atual, nova }) });
    const j = (await r.json().catch(() => ({}))) as { erro?: string };
    setMsg(r.ok ? { ok: true, t: 'Senha trocada. As outras sessões abertas foram encerradas.' } : { ok: false, t: j.erro ?? 'Não consegui trocar a senha.' });
    if (r.ok) {
      setAtual('');
      setNova('');
    }
  }

  return (
    <div className="max-w-xl space-y-4">
    <AvisosTelegram dados={dados} api={api} recarregar={recarregar} />
    <section className="space-y-4 rounded-lg border border-border p-4">
      <h2 className="font-medium">Minha conta</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Nome</dt><dd>{cliente.nome}</dd>
        <dt className="text-muted-foreground">E-mail</dt><dd>{cliente.email}</dd>
        <dt className="text-muted-foreground">Assinatura</dt><dd>{cliente.papel === 'admin' ? 'administrador' : cliente.ativoAte ? `paga até ${dia(cliente.ativoAte)}` : 'ativa'}</dd>
      </dl>
      {proprio && cliente.papel === 'cliente' && (
        <div className="space-y-3 border-t border-border pt-4">
          <h3 className="text-sm font-medium">Trocar a senha</h3>
          <Rotulo texto="Senha atual"><input className={campo} type="password" autoComplete="current-password" value={atual} onChange={(e) => setAtual(e.target.value)} /></Rotulo>
          <Rotulo texto="Senha nova (8 caracteres ou mais)"><input className={campo} type="password" autoComplete="new-password" value={nova} onChange={(e) => setNova(e.target.value)} /></Rotulo>
          <Button onClick={trocar} disabled={!atual || nova.length < 8}><Save className="size-4" /> Trocar</Button>
          {msg && <p className={cn('text-sm', msg.ok ? 'text-emerald-300' : 'text-red-300')}>{msg.t}</p>}
        </div>
      )}
      {cliente.papel === 'admin' && <p className={texto}>A senha do administrador é a mesma do /adm e se troca por lá.</p>}
    </section>
    </div>
  );
}

'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeft, Check, Circle, CircleCheck, Download, ExternalLink, LogOut, Pause, Play, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { CATEGORIAS, descreverBusca, montarUrlBusca, UFS } from '@/lib/olx/busca-url';
import { ARQUIVO_EXTENSAO, VERSAO_ATUAL_EXTENSAO, versaoMenor } from '@/lib/olx/extensao';
import { renderizar, variaveisDesconhecidas } from '@/lib/olx/mensagem';
import { REGRAS_VAZIAS, type Busca, type CategoriaOlx, type Config, type EstadoRobo, type Lead, type StatusLead } from '@/lib/olx/tipos';
import type { Resumo } from '@/lib/olx/funil';

interface Dados {
  cliente: { id: string; nome: string; email: string; papel: 'cliente' | 'admin'; ativoAte: number | null; assinaturaValida: boolean; extensaoPareada: boolean };
  config: Config;
  estado: EstadoRobo;
  leads: Lead[];
  resumo: Resumo;
  agora: number;
}

const CAB = { 'Content-Type': 'application/json', 'x-olx': '1' };
const ABAS = ['Resultados', 'O que buscar', 'Mensagem e ritmo', 'Extensão', 'Minha conta'] as const;
type Aba = (typeof ABAS)[number];

const ROTULO: Record<StatusLead, string> = { fila: 'Na fila', enviado: 'Enviado', respondeu: 'Respondeu', descartado: 'Descartado', ignorado: 'Ignorado', erro: 'Erro' };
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
  ms == null ? '—' : new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const dia = (ms: number | null) => (ms == null ? '—' : new Date(ms).toLocaleDateString('pt-BR'));
const dinheiro = (n: number | null) => (n == null ? '—' : `R$ ${n.toLocaleString('pt-BR')}`);
const linhas = (t: string) => t.split('\n').map((s) => s.trim()).filter(Boolean);
const virgulas = (t: string) => t.split(',').map((s) => s.trim()).filter(Boolean);
const numOuNull = (t: string) => (t.trim() === '' ? null : Number(t));
const texto = 'text-justify text-sm text-muted-foreground hyphens-auto';

const campo = 'h-9 w-full rounded-md border border-border bg-background px-2 text-sm';
const area = 'w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm';

function Rotulo({ texto: t, children, dica }: { texto: string; children: React.ReactNode; dica?: string }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-muted-foreground">{t}</span>
      {children}
      {dica && <span className="block text-xs text-muted-foreground/80">{dica}</span>}
    </label>
  );
}

function Numero({ valor, onChange, ...r }: { valor: number | null; onChange: (n: number | null) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return <input {...r} type="number" className={campo} value={valor ?? ''} onChange={(e) => onChange(numOuNull(e.target.value))} />;
}

/**
 * Campo de lista separada por vírgula que só vira lista ao sair do campo (deixa digitar a vírgula em paz).
 * Quem usa passa `key` com o valor salvo, para o campo recomeçar quando o valor muda por fora.
 */
function Virgulas({ valor, onChange, placeholder }: { valor: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [t, setT] = useState(valor.join(', '));
  return <input className={campo} value={t} placeholder={placeholder} onChange={(e) => setT(e.target.value)} onBlur={() => onChange(virgulas(t))} />;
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

  if (!dados || !cfg) return <main className="mx-auto max-w-6xl p-6 text-sm text-muted-foreground">{erro ?? 'Carregando…'}</main>;

  const { estado, cliente } = dados;
  const inicioHoje = new Date(new Date(dados.agora).setHours(0, 0, 0, 0)).getTime();
  const hoje = estado.envios.filter((e) => e >= inicioHoje).length;
  const modo = cfg.pausado ? 'Pausado' : cfg.modoSimulado ? 'Ensaio' : 'Enviando de verdade';
  const extensaoViva = estado.extensaoVistaEm != null && dados.agora - estado.extensaoVistaEm < 5 * 60_000;
  const extensaoVelha = estado.extensaoVersao != null && versaoMenor(estado.extensaoVersao, VERSAO_ATUAL_EXTENSAO);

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
          <span className={cn('rounded-full px-3 py-1 font-medium', cfg.pausado ? 'bg-zinc-500/20' : cfg.modoSimulado ? 'bg-sky-500/20 text-sky-300' : 'bg-red-500/25 text-red-300')}>{modo}</span>
          <span className={cn('rounded-full px-3 py-1', extensaoViva ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300')}>Robô: {extensaoViva ? 'ligado' : 'desligado'}</span>
          <span className={cn('rounded-full px-3 py-1', estado.sessao === 'ok' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-muted')}>
            OLX: {estado.sessao === 'ok' ? 'logado' : estado.sessao === 'verificacao' ? 'pediu verificação' : estado.sessao === 'expirada' ? 'deslogado' : 'não conferido'}
          </span>
          <span className="rounded-full bg-muted px-3 py-1">Hoje: {hoje}/{cfg.ritmo.maxPorDia}</span>
          <Button size="sm" variant={cfg.pausado ? 'default' : 'outline'} onClick={() => { const n = { ...cfg, pausado: !cfg.pausado }; setCfg(n); salvar(n); }}>
            {cfg.pausado ? <Play className="size-4" /> : <Pause className="size-4" />} {cfg.pausado ? 'Retomar' : 'Pausar'}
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
      {estado.ultimoErro && (
        <p className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" /> <span>{estado.ultimoErro}</span>
        </p>
      )}
      {extensaoVelha && (
        <p className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" /> <span>A extensão instalada é a {estado.extensaoVersao}; a atual é a {VERSAO_ATUAL_EXTENSAO}. Baixe de novo na aba Extensão.</span>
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

      {aba === 'Resultados' && <Resultados dados={dados} mudarLead={mudarLead} />}
      {aba === 'O que buscar' && <Buscas cfg={cfg} mexer={mexer} />}
      {aba === 'Mensagem e ritmo' && <MensagemRitmo cfg={cfg} mexer={mexer} salvarAgora={salvar} />}
      {aba === 'Extensão' && <Extensao dados={dados} viva={extensaoViva} />}
      {aba === 'Minha conta' && <Conta dados={dados} proprio={!alvo} />}

      {sujo && (aba === 'O que buscar' || aba === 'Mensagem e ritmo') && (
        <div className="sticky bottom-4 flex items-center justify-between rounded-lg border border-border bg-card p-3 shadow-lg">
          <span className="text-sm text-muted-foreground">Alterações ainda não salvas.</span>
          <Button onClick={() => salvar()}>
            <Save className="size-4" /> Salvar
          </Button>
        </div>
      )}
    </main>
  );
}

function PrimeirosPassos({ dados, cfg, irPara }: { dados: Dados; cfg: Config; irPara: (a: Aba) => void }) {
  const passos: { feito: boolean; titulo: string; aba: Aba }[] = [
    { feito: dados.cliente.extensaoPareada, titulo: 'Instalar a extensão no Chrome e entrar com este e-mail', aba: 'Extensão' },
    { feito: cfg.buscas.some((b) => b.ativa), titulo: 'Dizer o que buscar (carro, estado, preço, ano)', aba: 'O que buscar' },
    { feito: dados.leads.length > 0, titulo: 'Deixar o robô fazer a primeira busca (no ensaio ele só digita)', aba: 'Resultados' },
    { feito: !cfg.modoSimulado, titulo: 'Conferir o ensaio e passar para o envio de verdade', aba: 'Mensagem e ritmo' },
  ];
  if (passos.every((p) => p.feito)) return null;
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <h2 className="mb-2 font-medium">Primeiros passos</h2>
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

function Resultados({ dados, mudarLead }: { dados: Dados; mudarLead: (id: string, s: 'respondeu' | 'descartado' | 'fila') => void }) {
  const [filtro, setFiltro] = useState<StatusLead | 'todos'>('todos');
  const { resumo: r } = dados;
  const lista = useMemo(() => (filtro === 'todos' ? dados.leads : dados.leads.filter((l) => l.status === filtro)), [dados.leads, filtro]);
  const cartoes: { s: StatusLead; n: number }[] = (['respondeu', 'enviado', 'fila', 'descartado', 'ignorado', 'erro'] as StatusLead[]).map((s) => ({ s, n: r.porStatus[s] }));

  return (
    <section className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {cartoes.map(({ s, n }) => (
          <button key={s} onClick={() => setFiltro(filtro === s ? 'todos' : s)} className={cn('rounded-lg border p-3 text-left', filtro === s ? 'border-foreground' : 'border-border')}>
            <div className="text-2xl font-semibold tabular-nums">{n}</div>
            <div className={cn('mt-1 inline-block rounded px-1.5 text-xs', COR[s])}>{ROTULO[s]}</div>
          </button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        Taxa de resposta (só envios reais): <strong className="text-foreground">{r.taxaResposta == null ? '—' : `${Math.round(r.taxaResposta * 100)}%`}</strong>
        {' · '}tempo mediano até responder: <strong className="text-foreground">{r.medianaHorasAteResposta == null ? '—' : `${r.medianaHorasAteResposta.toFixed(1)} h`}</strong>
      </p>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
            <tr>
              <th className="p-2">Anúncio</th><th className="p-2">Preço</th><th className="p-2">Cidade</th><th className="p-2">Situação</th><th className="p-2">Enviado</th><th className="p-2">Motivo</th><th className="p-2" />
            </tr>
          </thead>
          <tbody>
            {lista.length === 0 && (
              <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">Nada por aqui ainda. Diga o que buscar e deixe o Chrome com a extensão aberto.</td></tr>
            )}
            {lista.map((l) => (
              <tr key={l.id} className={cn('border-t border-border align-top', l.status === 'respondeu' && 'bg-emerald-500/5')}>
                <td className="max-w-xs p-2">
                  <a href={l.url} target="_blank" rel="noreferrer" className="inline-flex items-start gap-1 hover:underline">
                    {l.titulo} <ExternalLink className="mt-1 size-3 shrink-0 opacity-60" />
                  </a>
                  {l.mensagem && <div className="mt-1 text-xs text-muted-foreground">“{l.mensagem}”{!l.real && ' (ensaio)'}</div>}
                  {l.status === 'respondeu' && (
                    <a href={`https://chat.olx.com.br/?list-id=${l.id}`} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-emerald-300 hover:underline">
                      Abrir a conversa no chat da OLX <ExternalLink className="size-3" />
                    </a>
                  )}
                </td>
                <td className="p-2 tabular-nums">{dinheiro(l.preco)}</td>
                <td className="p-2">{l.cidade}</td>
                <td className="p-2"><span className={cn('rounded px-1.5 py-0.5 text-xs', COR[l.status])}>{ROTULO[l.status]}</span></td>
                <td className="p-2 tabular-nums">{quando(l.enviadoEm)}</td>
                <td className="p-2 text-xs text-muted-foreground">{l.motivo ?? ''}</td>
                <td className="whitespace-nowrap p-2 text-right">
                  {l.status === 'enviado' && <Button size="sm" variant="outline" onClick={() => mudarLead(l.id, 'respondeu')}><Check className="size-3" /> Respondeu</Button>}{' '}
                  {(l.status === 'enviado' || l.status === 'fila') && <Button size="sm" variant="ghost" onClick={() => mudarLead(l.id, 'descartado')}>Descartar</Button>}
                  {(l.status === 'erro' || l.status === 'ignorado') && l.enviadoEm == null && <Button size="sm" variant="ghost" onClick={() => mudarLead(l.id, 'fila')}>Pôr na fila</Button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Buscas({ cfg, mexer }: { cfg: Config; mexer: (f: (c: Config) => Config) => void }) {
  const nova = (): Busca => ({
    id: `busca${Date.now().toString(36)}`,
    nome: 'Nova busca',
    ativa: true,
    montada: { categoria: 'carros', uf: null, termo: '' },
    url: '',
    maxPaginas: 2,
    regras: { ...REGRAS_VAZIAS, apenasParticular: true, idadeMaxDias: 7 },
    mensagens: [],
  });
  const editar = (i: number, f: (b: Busca) => Busca) => mexer((c) => ({ ...c, buscas: c.buscas.map((b, j) => (j === i ? f(b) : b)) }));
  const regra = (i: number, p: Partial<Busca['regras']>) => editar(i, (x) => ({ ...x, regras: { ...x.regras, ...p } }));

  return (
    <section className="space-y-4">
      <p className={texto}>
        Cada busca diz ao robô o que procurar. Ele lê as primeiras páginas da OLX (as mais recentes primeiro), separa o que atende a tudo que você marcou e põe na fila de mensagens.
        O que não atende fica em “Ignorado”, com o motivo.
      </p>
      {cfg.buscas.map((b, i) => {
        const m = b.montada;
        const url = m ? montarUrlBusca(m, b.regras) : b.url;
        return (
          <div key={b.id} className="space-y-4 rounded-lg border border-border p-4">
            <div className="flex flex-wrap items-center gap-3">
              <Input value={b.nome} onChange={(e) => editar(i, (x) => ({ ...x, nome: e.target.value }))} className="max-w-xs" />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={b.ativa} onChange={(e) => editar(i, (x) => ({ ...x, ativa: e.target.checked }))} /> Ativa</label>
              <Button size="sm" variant="ghost" className="ml-auto text-red-300" onClick={() => window.confirm(`Remover a busca “${b.nome}”?`) && mexer((c) => ({ ...c, buscas: c.buscas.filter((_, j) => j !== i) }))}><Trash2 className="size-4" /> Remover</Button>
            </div>
            {m && <p className="text-xs text-muted-foreground">{descreverBusca(m, b.regras)}</p>}

            {m ? (
              <div className="grid gap-3 sm:grid-cols-3">
                <Rotulo texto="Categoria">
                  <select className={campo} value={m.categoria} onChange={(e) => editar(i, (x) => ({ ...x, montada: { ...m, categoria: e.target.value as CategoriaOlx } }))}>
                    {Object.entries(CATEGORIAS).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}
                  </select>
                </Rotulo>
                <Rotulo texto="Estado">
                  <select className={campo} value={m.uf ?? ''} onChange={(e) => editar(i, (x) => ({ ...x, montada: { ...m, uf: e.target.value || null } }))}>
                    <option value="">Brasil inteiro</option>
                    {UFS.map((u) => <option key={u.uf} value={u.uf}>{u.nome}</option>)}
                  </select>
                </Rotulo>
                <Rotulo texto="Marca ou modelo (opcional)" dica="O que você digitaria na busca da OLX: hilux, civic, strada…">
                  <input className={campo} value={m.termo} onChange={(e) => editar(i, (x) => ({ ...x, montada: { ...m, termo: e.target.value } }))} />
                </Rotulo>
              </div>
            ) : (
              <Rotulo texto="Endereço da busca na OLX" dica={b.url && !/^https:\/\/([a-z0-9-]+\.)*olx\.com\.br\//i.test(b.url) ? 'Precisa ser um endereço da olx.com.br, senão a busca é descartada ao salvar.' : 'Faça a busca no site da OLX com os filtros que quiser e cole aqui o endereço da página.'}>
                <input className={campo} value={b.url} placeholder="https://www.olx.com.br/autos-e-pecas/…" onChange={(e) => editar(i, (x) => ({ ...x, url: e.target.value }))} />
              </Rotulo>
            )}

            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <Rotulo texto="Preço mín. (R$)"><Numero valor={b.regras.precoMin} onChange={(n) => regra(i, { precoMin: n })} /></Rotulo>
              <Rotulo texto="Preço máx. (R$)"><Numero valor={b.regras.precoMax} onChange={(n) => regra(i, { precoMax: n })} /></Rotulo>
              <Rotulo texto="Ano mín."><Numero valor={b.regras.anoMin} onChange={(n) => regra(i, { anoMin: n })} /></Rotulo>
              <Rotulo texto="Ano máx."><Numero valor={b.regras.anoMax} onChange={(n) => regra(i, { anoMax: n })} /></Rotulo>
              <Rotulo texto="Km máx."><Numero valor={b.regras.kmMax} onChange={(n) => regra(i, { kmMax: n })} /></Rotulo>
              <Rotulo texto="Publicado há até (dias)"><Numero valor={b.regras.idadeMaxDias} onChange={(n) => regra(i, { idadeMaxDias: n })} /></Rotulo>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Rotulo texto="Só estas cidades (separe por vírgula)" dica="Vazio = o estado inteiro."><Virgulas key={b.regras.cidades.join('|')} valor={b.regras.cidades} onChange={(v) => regra(i, { cidades: v })} placeholder="Joinville, Blumenau" /></Rotulo>
              <Rotulo texto="Título precisa ter"><Virgulas key={b.regras.palavrasObrigatorias.join('|')} valor={b.regras.palavrasObrigatorias} onChange={(v) => regra(i, { palavrasObrigatorias: v })} placeholder="4x4, diesel" /></Rotulo>
              <Rotulo texto="Título não pode ter"><Virgulas key={b.regras.palavrasProibidas.join('|')} valor={b.regras.palavrasProibidas} onChange={(v) => regra(i, { palavrasProibidas: v })} placeholder="leilão, sinistro" /></Rotulo>
            </div>
            <div className="flex flex-wrap gap-5 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={b.regras.apenasParticular} onChange={(e) => regra(i, { apenasParticular: e.target.checked })} /> Só vendedor particular</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={b.regras.ignorarPatrocinados} onChange={(e) => regra(i, { ignorarPatrocinados: e.target.checked })} /> Ignorar patrocinados</label>
              <label className="flex items-center gap-2">Páginas por rodada <input type="number" min={1} max={5} className="h-8 w-16 rounded-md border border-border bg-background px-2" value={b.maxPaginas} onChange={(e) => editar(i, (x) => ({ ...x, maxPaginas: Number(e.target.value) || 1 }))} /></label>
            </div>
            <Rotulo texto="Mensagem só desta busca (uma por linha; vazio usa a padrão)">
              <textarea className={area} rows={2} value={b.mensagens.join('\n')} onChange={(e) => editar(i, (x) => ({ ...x, mensagens: e.target.value.split('\n') }))} onBlur={() => editar(i, (x) => ({ ...x, mensagens: linhas(x.mensagens.join('\n')) }))} />
            </Rotulo>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              {url ? <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline">Ver esta busca na OLX <ExternalLink className="size-3" /></a> : <span />}
              <button className="underline" onClick={() => editar(i, (x) => (x.montada ? { ...x, url: montarUrlBusca(x.montada, x.regras), montada: null } : { ...x, montada: { categoria: 'carros', uf: null, termo: '' } }))}>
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

function MensagemRitmo({ cfg, mexer, salvarAgora }: { cfg: Config; mexer: (f: (c: Config) => Config) => void; salvarAgora: (c: Config) => void }) {
  const exemplo = { titulo: 'Toyota Hilux CD SRX 4X4 2024', cidade: 'Joinville', preco: 275900 };
  const desconhecidas = [...new Set(cfg.mensagensPadrao.flatMap(variaveisDesconhecidas))];
  const r = cfg.ritmo;
  const setR = (p: Partial<Config['ritmo']>) => mexer((c) => ({ ...c, ritmo: { ...c.ritmo, ...p } }));

  function trocarModo(simulado: boolean) {
    if (!simulado && !window.confirm('Sair do ensaio: a extensão vai ENVIAR mensagens de verdade pela conta da OLX logada no seu Chrome, dentro do ritmo configurado. Continuar?')) return;
    const n = { ...cfg, modoSimulado: simulado };
    mexer(() => n);
    salvarAgora(n);
  }

  return (
    <section className="space-y-6">
      <div className="space-y-3 rounded-lg border border-border p-4">
        <h2 className="font-medium">Mensagem padrão</h2>
        <p className={texto}>
          Uma por linha; cada envio sorteia uma. Use {'{titulo}'}, {'{cidade}'} e {'{preco}'} para puxar dados do anúncio e [Olá|Oi|Bom dia] para variar palavras. Mensagem curta e
          sem link responde mais e chama menos atenção.
        </p>
        <textarea className={area} rows={4} value={cfg.mensagensPadrao.join('\n')} onChange={(e) => mexer((c) => ({ ...c, mensagensPadrao: e.target.value.split('\n') }))} />
        {desconhecidas.length > 0 && <p className="text-sm text-amber-300">Variável que não existe: {desconhecidas.map((v) => `{${v}}`).join(', ')}. Ela iria como está para o anunciante.</p>}
        <div className="rounded-md bg-muted/40 p-3 text-sm">
          <div className="mb-1 text-xs text-muted-foreground">Prévia (um sorteio)</div>
          {linhas(cfg.mensagensPadrao.join('\n')).slice(0, 3).map((m, i) => <p key={i} className="mb-1">“{renderizar(m, exemplo)}”</p>)}
        </div>
      </div>

      <div className="space-y-3 rounded-lg border border-border p-4">
        <h2 className="font-medium">Ritmo de envio</h2>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Rotulo texto="Começa às (h)"><Numero valor={r.horaInicio} onChange={(n) => setR({ horaInicio: n ?? 9 })} min={0} max={23} /></Rotulo>
          <Rotulo texto="Termina às (h)"><Numero valor={r.horaFim} onChange={(n) => setR({ horaFim: n ?? 19 })} min={1} max={24} /></Rotulo>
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
        <p className={texto}>Horário de Brasília. O intervalo entre dois envios é sorteado entre o mínimo e o máximo. Mais de 20 por dia aumenta o risco de a OLX limitar a conta.</p>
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
        <p className={texto}>
          No ensaio a extensão busca, filtra e DIGITA a mensagem na caixa do chat, mas não aperta “enviar”: o anúncio aparece nos resultados marcado como ensaio. Passe para o envio real
          só depois de ver o ensaio funcionando na sua tela.
        </p>
        <div className="flex gap-2">
          <Button variant={cfg.modoSimulado ? 'default' : 'outline'} onClick={() => trocarModo(true)}>Ensaio (não envia)</Button>
          <Button variant={!cfg.modoSimulado ? 'destructive' : 'outline'} onClick={() => trocarModo(false)}>Enviar de verdade</Button>
        </div>
      </div>
    </section>
  );
}

function Extensao({ dados, viva }: { dados: Dados; viva: boolean }) {
  const { estado, cliente } = dados;
  return (
    <section className="max-w-3xl space-y-4 rounded-lg border border-border p-4">
      <h2 className="font-medium">Extensão do Chrome</h2>
      <p className={texto}>
        Quem trabalha na OLX é a extensão, dentro do seu Chrome, com a sua conta da OLX já logada. Eu não peço nem guardo a sua senha da OLX. A extensão abre uma janela pequena,
        digita no ritmo de uma pessoa e mostra uma faixa azul com o botão Parar. O Chrome precisa ficar aberto (pode ficar minimizado) e o computador ligado. Se a OLX bloquear ou pedir
        verificação, a extensão para sozinha e avisa: essa parte é sua.
      </p>
      <a href={ARQUIVO_EXTENSAO} download className="inline-flex items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background">
        <Download className="size-4" /> Baixar a extensão (versão {VERSAO_ATUAL_EXTENSAO})
      </a>
      <ol className="list-decimal space-y-1.5 pl-5 text-sm">
        <li>Descompacte o arquivo baixado numa pasta que você não vá apagar (por exemplo, Documentos).</li>
        <li>No Chrome, abra <code className="rounded bg-muted px-1">chrome://extensions</code> e ligue o <strong>Modo do desenvolvedor</strong>, no canto de cima.</li>
        <li>Clique em <strong>Carregar sem compactação</strong> e escolha a pasta descompactada.</li>
        <li>Fixe o ícone da extensão na barra, clique nele e entre com o <strong>mesmo e-mail e senha deste painel</strong> ({cliente.email}).</li>
        <li>Entre na sua conta da OLX nesse mesmo Chrome.</li>
      </ol>
      <div className="grid gap-2 rounded-md bg-muted/40 p-3 text-sm sm:grid-cols-3">
        <div>Pareada: <strong>{cliente.extensaoPareada ? 'sim' : 'ainda não'}</strong></div>
        <div>Última conversa: <strong>{estado.extensaoVistaEm ? quando(estado.extensaoVistaEm) : 'nunca'}</strong> {viva && <span className="text-emerald-300">(ligada)</span>}</div>
        <div>Versão instalada: <strong>{estado.extensaoVersao ?? '—'}</strong></div>
      </div>
      <p className={texto}>Entrar de novo em outro Chrome desliga o anterior: cada conta tem um robô só, para a OLX não ver a mesma conta mandando mensagem de dois lugares.</p>
    </section>
  );
}

function Conta({ dados, proprio }: { dados: Dados; proprio: boolean }) {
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
    <section className="max-w-xl space-y-4 rounded-lg border border-border p-4">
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
  );
}

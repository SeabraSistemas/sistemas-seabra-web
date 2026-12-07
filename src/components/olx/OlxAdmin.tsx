'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bell, Bug, Check, Copy, ImageIcon, KeyRound, Lightbulb, LogOut, Mail, Plus, RotateCcw, Send, Unplug } from 'lucide-react';
import { Assistente } from '@/components/olx/Assistente';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Resumo } from '@/lib/olx/funil';
import { MAX_TEXTO_RECADO, type Recado } from '@/lib/olx/recados';
import { ROTULO_TIPO, ROTULOS_CONTEXTO, type TipoRelato } from '@/lib/olx/relatos';
import { MIN_SENHA, TELAS_INICIO } from '@/lib/olx/tipos';

interface Linha {
  id: string;
  nome: string;
  email: string;
  papel: 'cliente' | 'admin';
  ativo: boolean;
  ativoAte: number | null;
  assinaturaValida: boolean;
  notas: string;
  criadoEm: number;
  ultimoLoginEm: number | null;
  extensaoPareada: boolean;
  telegram: boolean;
  extensaoVistaEm: number | null;
  extensaoVersao: string | null;
  ultimoErro: string | null;
  enviadosHoje: number;
  modo: 'pausado' | 'ensaio' | 'real';
  buscas: number;
  inicio: { passo: number; concluidoEm: number | null; acompanhadoEm: number | null };
  diagnostico: { nivel: 'ok' | 'aviso' | 'erro'; problemas: string[] };
  resumo: Resumo;
}

const CAB = { 'Content-Type': 'application/json', 'x-olx': '1' };
const campo = 'h-9 w-full rounded-md border border-border bg-background px-2 text-sm';
const texto = 'text-justify text-sm text-muted-foreground hyphens-auto';
const quando = (ms: number | null) => (ms == null ? '—' : new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }));
/** ms → "2026-12-31" (dia de Brasília), para o campo de data. */
const paraCampo = (ms: number | null) => (ms == null ? '' : new Date(ms - 3 * 3_600_000).toISOString().slice(0, 10));

/** Mostra a senha provisória uma vez, com o texto pronto para mandar ao cliente. */
function SenhaGerada({ email, senha, fechar }: { email: string; senha: string; fechar: () => void }) {
  const [copiado, setCopiado] = useState(false);
  const recado = `Seu acesso à Prospecção OLX:\n${typeof window !== 'undefined' ? window.location.origin : ''}/olx\nE-mail: ${email}\nSenha provisória: ${senha}\nNo primeiro acesso, troque a senha em "Minha conta".`;
  return (
    <div className="space-y-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm">
      <p className="font-medium text-emerald-200">Senha provisória gerada. Ela não aparece de novo: copie agora e mande ao cliente.</p>
      <pre className="whitespace-pre-wrap rounded-md bg-background p-3 text-xs">{recado}</pre>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => { navigator.clipboard.writeText(recado); setCopiado(true); }}><Copy className="size-4" /> {copiado ? 'Copiado' : 'Copiar o recado'}</Button>
        <Button size="sm" variant="ghost" onClick={fechar}>Fechar</Button>
      </div>
    </div>
  );
}

interface SituacaoBot {
  configurado: boolean;
  usuario: string | null;
  webhookOk: boolean;
  pendentes: number;
  ultimoErro: string | null;
}

/** Um bot só para os avisos de todos os clientes. O token é colado aqui uma vez e nunca volta para a tela. */
function BotTelegram({ ligados }: { ligados: number }) {
  const [s, setS] = useState<SituacaoBot | null>(null);
  const [token, setToken] = useState('');
  const [trocar, setTrocar] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);

  const ler = useCallback(async () => {
    const r = await fetch('/olx/api/admin/telegram', { cache: 'no-store' });
    if (r.ok) setS((await r.json()) as SituacaoBot);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- busca na montagem; o setState só roda depois do fetch
    ler();
  }, [ler]);

  async function ligar() {
    setSalvando(true);
    const r = await fetch('/olx/api/admin/telegram', { method: 'POST', headers: CAB, body: JSON.stringify({ token }) });
    const j = (await r.json().catch(() => ({}))) as { usuario?: string; erro?: string };
    setSalvando(false);
    setMsg(r.ok ? { ok: true, t: `Bot @${j.usuario} ligado. O bloco “Avisos no Telegram” já aparece no painel dos clientes.` } : { ok: false, t: j.erro ?? 'Não consegui ligar o bot.' });
    if (r.ok) {
      setToken('');
      setTrocar(false);
    }
    ler();
  }

  const formulario = (
    <div className="flex flex-wrap gap-2">
      <input className={cn(campo, 'max-w-md')} type="password" autoComplete="off" placeholder="Token do BotFather" value={token} onChange={(e) => setToken(e.target.value)} />
      <Button onClick={ligar} disabled={salvando || token.trim().length < 30}><Bell className="size-4" /> {salvando ? 'Ligando…' : 'Ligar o bot'}</Button>
    </div>
  );

  return (
    <section className="space-y-3 rounded-lg border border-border p-4">
      <h2 className="flex items-center gap-2 font-medium"><Bell className="size-4" /> Bot de avisos no Telegram</h2>
      {!s ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : s.configurado ? (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-full bg-emerald-500/20 px-2.5 py-1 text-emerald-300">@{s.usuario} ligado</span>
            <span className={cn('rounded-full px-2.5 py-1', s.webhookOk ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300')}>{s.webhookOk ? 'recebendo mensagens' : 'webhook com problema'}</span>
            <span className="rounded-full bg-muted px-2.5 py-1">{ligados} {ligados === 1 ? 'cliente' : 'clientes'} com aviso ligado</span>
            <button className="text-xs text-muted-foreground underline" onClick={() => setTrocar(!trocar)}>{trocar ? 'Cancelar' : 'Trocar o token'}</button>
          </div>
          {s.ultimoErro && <p className="text-xs text-amber-300">Último erro do Telegram: {s.ultimoErro}</p>}
          {trocar && formulario}
        </>
      ) : (
        <>
          <p className={texto}>Um bot só manda os avisos para todos os clientes; cada cliente liga o próprio Telegram pelo botão no painel dele. Para criar o bot:</p>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>No Telegram, abra o <strong>@BotFather</strong> (o oficial, com o selo azul) e mande <code className="rounded bg-muted px-1">/newbot</code>.</li>
            <li>Nome: <strong>Seabra · Avisos de prospecção</strong> (aparece no topo da conversa).</li>
            <li>Usuário: precisa terminar em “bot”, por exemplo <strong>seabra_prospeccao_bot</strong>. Evito pôr só “OLX” no nome para não parecer o bot oficial da OLX.</li>
            <li>O BotFather responde com o token (números, dois-pontos e letras). Cole aqui e clique em Ligar o bot. Ele fica guardado no servidor e não aparece de novo.</li>
          </ol>
          {formulario}
        </>
      )}
      {msg && <p className={cn('text-sm', msg.ok ? 'text-emerald-300' : 'text-red-300')}>{msg.t}</p>}
    </section>
  );
}

/** Botão que abre a caixa de texto de um recado ao cliente (solto ou resposta a um relato). */
function EscreverRecado({ clienteId, relatoId, rotulo, aoEnviar }: { clienteId: string; relatoId?: string; rotulo: string; aoEnviar: () => void }) {
  const [aberto, setAberto] = useState(false);
  const [txt, setTxt] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  async function enviar() {
    setEnviando(true);
    setMsg(null);
    const r = await fetch('/olx/api/admin/recados', { method: 'POST', headers: CAB, body: JSON.stringify({ clienteId, relatoId, texto: txt }) }).catch(() => null);
    const j = (await r?.json().catch(() => ({}))) as { erro?: string; telegram?: boolean } | undefined;
    setEnviando(false);
    if (!r?.ok) return setMsg({ ok: false, t: j?.erro ?? 'Não consegui enviar.' });
    setTxt('');
    setAberto(false);
    setMsg({ ok: true, t: j?.telegram ? 'Enviado (e no Telegram dele).' : 'Enviado.' });
    aoEnviar();
  }
  if (!aberto)
    return (
      <span className="inline-flex items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => { setAberto(true); setMsg(null); }}>
          <Mail className="size-4" /> {rotulo}
        </Button>
        {msg && <span className={cn('text-xs', msg.ok ? 'text-emerald-300' : 'text-red-300')}>{msg.t}</span>}
      </span>
    );
  return (
    <div className="w-full space-y-2">
      <textarea className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm" rows={4} maxLength={MAX_TEXTO_RECADO} value={txt} autoFocus onChange={(e) => setTxt(e.target.value)} />
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={enviar} disabled={enviando || !txt.trim()}>
          <Send className="size-4" /> Enviar
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setAberto(false)}>
          Cancelar
        </Button>
        {msg && <span className={cn('text-xs', msg.ok ? 'text-emerald-300' : 'text-red-300')}>{msg.t}</span>}
      </div>
    </div>
  );
}

/** Recados já mandados, com quando o cliente leu. */
function RecadosEnviados({ itens }: { itens: Recado[] }) {
  if (itens.length === 0) return null;
  return (
    <ul className="space-y-1.5">
      {itens.map((m) => (
        <li key={m.id} className="rounded-md border border-border/60 bg-muted/10 p-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
            <Mail className="size-3" /> {quando(m.criadoEm)}
            <span className={cn('rounded-full px-2 py-0.5', m.lidoEm ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300')}>{m.lidoEm ? `lido ${quando(m.lidoEm)}` : 'não lido'}</span>
          </div>
          <p className="mt-1 whitespace-pre-wrap text-justify text-sm text-foreground/90 hyphens-auto">{m.texto}</p>
        </li>
      ))}
    </ul>
  );
}

interface RelatoLinha {
  id: string;
  clienteId: string;
  criadoEm: number;
  tipo: TipoRelato;
  texto: string;
  contexto: Record<string, string>;
  temImagem: boolean;
  status: 'novo' | 'resolvido';
  resolvidoEm: number | null;
  cliente: { nome: string; email: string };
}

const ETIQUETA_TIPO: Record<TipoRelato, { Icone: typeof Bug; cor: string }> = {
  bug: { Icone: Bug, cor: 'bg-red-500/15 text-red-300' },
  melhoria: { Icone: Lightbulb, cor: 'bg-sky-500/15 text-sky-300' },
};

/** O que os clientes mandaram pelo assistente do painel, com as minhas respostas. Os prints dos novos já vêm abertos. */
function Relatos({ recados, aoResponder }: { recados: Recado[]; aoResponder: () => void }) {
  const [lista, setLista] = useState<RelatoLinha[] | null>(null);
  const [filtro, setFiltro] = useState<'todos' | TipoRelato>('todos');
  const [verResolvidos, setVerResolvidos] = useState(false);
  const [imagens, setImagens] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string | null>(null);
  const pedidos = useRef(new Set<string>());
  const verImagem = useCallback(async (id: string) => {
    pedidos.current.add(id);
    const r = await fetch(`/olx/api/admin/relatos?imagem=${encodeURIComponent(id)}`, { cache: 'no-store' });
    const j = (await r.json().catch(() => ({}))) as { imagem?: string | null };
    if (r.ok && j.imagem) setImagens((m) => ({ ...m, [id]: j.imagem as string }));
    else setErro('Não consegui abrir o print.');
  }, []);
  const ler = useCallback(async () => {
    const r = await fetch('/olx/api/admin/relatos', { cache: 'no-store' });
    if (!r.ok) return setErro('Não consegui ler os relatos.');
    const relatos = ((await r.json()) as { relatos: RelatoLinha[] }).relatos;
    setLista(relatos);
    for (const x of relatos.filter((y) => y.status === 'novo' && y.temImagem).slice(0, 12)) if (!pedidos.current.has(x.id)) verImagem(x.id);
  }, [verImagem]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- busca na montagem; o setState só roda depois do fetch
    ler();
    const t = setInterval(ler, 60_000);
    return () => clearInterval(t);
  }, [ler]);

  async function marcar(id: string, status: 'novo' | 'resolvido') {
    const r = await fetch('/olx/api/admin/relatos', { method: 'PATCH', headers: CAB, body: JSON.stringify({ id, status }) });
    if (!r.ok) setErro('Não consegui marcar.');
    ler();
  }

  const doFiltro = (lista ?? []).filter((r) => filtro === 'todos' || r.tipo === filtro);
  const novos = lista?.filter((r) => r.status === 'novo') ?? [];
  const novosDoFiltro = doFiltro.filter((r) => r.status === 'novo');
  const mostrados = doFiltro.filter((r) => verResolvidos || r.status === 'novo');
  const novosDe = (k: TipoRelato) => novos.filter((r) => r.tipo === k).length;
  return (
    <section id="relatos" className={cn('space-y-3 rounded-lg border p-4', novos.length > 0 ? 'border-amber-500/50' : 'border-border')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-medium">
          <Bug className="size-4" /> Bugs e melhorias
          {novos.length > 0 && <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs text-amber-300">{novos.length} {novos.length === 1 ? 'novo' : 'novos'}</span>}
        </h2>
        {doFiltro.length > novosDoFiltro.length && (
          <button className="text-xs text-muted-foreground underline" onClick={() => setVerResolvidos(!verResolvidos)}>
            {verResolvidos ? 'Esconder os resolvidos' : `Ver os resolvidos (${doFiltro.length - novosDoFiltro.length})`}
          </button>
        )}
      </div>
      {lista && lista.length > 0 && (
        <div className="flex flex-wrap gap-1 text-xs">
          {(['todos', 'bug', 'melhoria'] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={filtro === k}
              onClick={() => setFiltro(k)}
              className={cn('rounded-full border px-2.5 py-1', filtro === k ? 'border-foreground bg-foreground text-background' : 'border-border text-muted-foreground hover:text-foreground')}
            >
              {k === 'todos' ? 'Todos' : `${k === 'bug' ? 'Bugs' : 'Melhorias'}${novosDe(k) ? ` (${novosDe(k)})` : ''}`}
            </button>
          ))}
        </div>
      )}
      {erro && <p className="text-sm text-red-300">{erro}</p>}
      {!lista ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : mostrados.length === 0 ? (
        <p className="text-sm text-muted-foreground">{filtro === 'melhoria' ? 'Nenhuma melhoria em aberto.' : filtro === 'bug' ? 'Nenhum bug em aberto.' : 'Nada em aberto.'}</p>
      ) : (
        <ul className="space-y-3">
          {mostrados.map((r) => {
            const { Icone, cor } = ETIQUETA_TIPO[r.tipo] ?? ETIQUETA_TIPO.bug;
            return (
            <li key={r.id} className={cn('space-y-2 rounded-md border p-3 text-sm', r.status === 'novo' ? 'border-border bg-muted/20' : 'border-border/60 opacity-70')}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2 font-medium">
                    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-normal', cor)}>
                      <Icone className="size-3" /> {ROTULO_TIPO[r.tipo] ?? ROTULO_TIPO.bug}
                    </span>
                    {r.cliente.nome}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {r.cliente.email} · {quando(r.criadoEm)}
                    {r.status === 'resolvido' && ` · resolvido ${quando(r.resolvidoEm)}`}
                  </div>
                </div>
                <Button size="sm" variant={r.status === 'novo' ? 'default' : 'outline'} onClick={() => marcar(r.id, r.status === 'novo' ? 'resolvido' : 'novo')}>
                  {r.status === 'novo' ? <Check className="size-4" /> : <RotateCcw className="size-4" />} {r.status === 'novo' ? 'Resolvido' : 'Reabrir'}
                </Button>
              </div>
              {r.texto ? <p className="whitespace-pre-wrap text-justify hyphens-auto">{r.texto}</p> : <p className="text-xs italic text-muted-foreground">Sem texto, só o print.</p>}
              {r.temImagem &&
                (imagens[r.id] ? (
                  <a href={imagens[r.id]} target="_blank" rel="noreferrer" title="Abrir o print inteiro">
                    {/* eslint-disable-next-line @next/next/no-img-element -- print guardado no banco (data URL) */}
                    <img src={imagens[r.id]} alt={`Print enviado por ${r.cliente.nome}`} className="max-h-96 w-full rounded-md border border-border object-contain" />
                  </a>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => verImagem(r.id)}>
                    <ImageIcon className="size-4" /> Ver o print
                  </Button>
                ))}
              <dl className="grid gap-x-4 gap-y-0.5 text-xs text-muted-foreground sm:grid-cols-2">
                {Object.keys(ROTULOS_CONTEXTO)
                  .filter((k) => r.contexto[k])
                  .map((k) => (
                    <div key={k} className="flex min-w-0 gap-1">
                      <dt className="shrink-0">{ROTULOS_CONTEXTO[k]}:</dt>
                      <dd className="truncate text-foreground/80" title={r.contexto[k]}>
                        {r.contexto[k]}
                      </dd>
                    </div>
                  ))}
                {r.contexto.relatadoPor && (
                  <div className="flex gap-1">
                    <dt>Relatado por:</dt>
                    <dd className="text-foreground/80">{r.contexto.relatadoPor}</dd>
                  </div>
                )}
              </dl>
              <RecadosEnviados itens={recados.filter((m) => m.relatoId === r.id).reverse()} />
              <EscreverRecado clienteId={r.clienteId} relatoId={r.id} rotulo="Responder" aoEnviar={aoResponder} />
            </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function OlxAdmin() {
  const [linhas, setLinhas] = useState<Linha[] | null>(null);
  const [agora, setAgora] = useState(0);
  const [erro, setErro] = useState<string | null>(null);
  const [senha, setSenha] = useState<{ email: string; senha: string } | null>(null);
  const [novo, setNovo] = useState({ nome: '', email: '', ativoAte: '', notas: '' });
  const [criando, setCriando] = useState(false);
  const [recados, setRecados] = useState<Recado[]>([]);

  const lerRecados = useCallback(async () => {
    const r = await fetch('/olx/api/admin/recados', { cache: 'no-store' }).catch(() => null);
    if (r?.ok) setRecados(((await r.json()) as { recados: Recado[] }).recados);
  }, []);

  const carregar = useCallback(async () => {
    lerRecados();
    const r = await fetch('/olx/api/admin/clientes', { cache: 'no-store' });
    if (r.status === 401) return void (window.location.href = '/olx/entrar');
    const j = (await r.json().catch(() => ({}))) as { clientes?: Linha[]; agora?: number; erro?: string };
    if (!r.ok || !j.clientes) return setErro(j.erro ?? `HTTP ${r.status}`);
    setLinhas(j.clientes);
    setAgora(j.agora ?? Date.now());
    setErro(null);
  }, [lerRecados]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- busca na montagem; o setState só roda depois do fetch
    carregar();
    const t = setInterval(carregar, 30_000);
    return () => clearInterval(t);
  }, [carregar]);

  async function criar() {
    setCriando(true);
    const r = await fetch('/olx/api/admin/clientes', { method: 'POST', headers: CAB, body: JSON.stringify(novo) });
    const j = (await r.json().catch(() => ({}))) as { email?: string; senha?: string; erro?: string };
    setCriando(false);
    if (!r.ok || !j.senha) return setErro(j.erro ?? 'Não consegui criar o cliente.');
    setSenha({ email: j.email as string, senha: j.senha });
    setNovo({ nome: '', email: '', ativoAte: '', notas: '' });
    carregar();
  }

  async function patch(corpo: Record<string, unknown>) {
    const r = await fetch('/olx/api/admin/clientes', { method: 'PATCH', headers: CAB, body: JSON.stringify(corpo) });
    const j = (await r.json().catch(() => ({}))) as { senha?: string; erro?: string };
    if (!r.ok) setErro(j.erro ?? 'Não consegui salvar.');
    carregar();
    return j;
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Prospecção OLX · clientes</h1>
          <p className="text-sm text-muted-foreground">Quem contratou, se o robô de cada um está ligado e como estão as respostas.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/olx" className="rounded-md border border-border px-3 py-1.5 text-sm">Meu painel</Link>
          <form method="post" action="/olx/api/sair"><Button size="sm" variant="ghost" type="submit"><LogOut className="size-4" /> Sair</Button></form>
        </div>
      </header>

      {erro && <p className="rounded-md bg-red-500/15 p-2 text-sm text-red-300">{erro}</p>}
      {senha && <SenhaGerada email={senha.email} senha={senha.senha} fechar={() => setSenha(null)} />}

      <Relatos recados={recados} aoResponder={lerRecados} />

      <section className="space-y-3 rounded-lg border border-border p-4">
        <h2 className="font-medium">Novo cliente</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <input className={campo} placeholder="Nome" value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} />
          <input className={campo} placeholder="E-mail" type="email" value={novo.email} onChange={(e) => setNovo({ ...novo, email: e.target.value })} />
          <label className="flex items-center gap-2 text-xs text-muted-foreground">Pago até <input className={campo} type="date" value={novo.ativoAte} onChange={(e) => setNovo({ ...novo, ativoAte: e.target.value })} /></label>
          <input className={campo} placeholder="Notas (plano, telefone…)" value={novo.notas} onChange={(e) => setNovo({ ...novo, notas: e.target.value })} />
        </div>
        <Button onClick={criar} disabled={criando || !novo.email}><Plus className="size-4" /> Criar e gerar senha provisória</Button>
        <p className={texto}>O cliente entra com esse e-mail no painel e na extensão. Sem data em “pago até”, o acesso não vence; com data, o robô para sozinho no dia seguinte.</p>
      </section>

      <BotTelegram ligados={linhas?.filter((c) => c.telegram).length ?? 0} />

      {!linhas ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : (
        <section className="space-y-3">
          {linhas.map((c) => {
            const viva = c.extensaoVistaEm != null && agora - c.extensaoVistaEm < 5 * 60_000;
            return (
              <div key={c.id} className={cn('space-y-3 rounded-lg border p-4', !c.assinaturaValida ? 'border-red-500/40' : 'border-border')}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-medium">{c.nome} {c.papel === 'admin' && <span className="text-xs text-muted-foreground">(você)</span>}</div>
                    <div className="text-xs text-muted-foreground">{c.email} · último acesso {quando(c.ultimoLoginEm)}</div>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span
                      title={c.diagnostico.problemas.join('\n') || 'Tudo certo'}
                      className={cn('rounded-full px-2.5 py-1 font-medium', c.diagnostico.nivel === 'erro' ? 'bg-red-500/20 text-red-300' : c.diagnostico.nivel === 'aviso' ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300')}
                    >
                      {c.diagnostico.nivel === 'ok' ? 'Tudo certo' : c.diagnostico.problemas[0]}
                      {c.diagnostico.problemas.length > 1 && ` +${c.diagnostico.problemas.length - 1}`}
                    </span>
                    <span className={cn('rounded-full px-2.5 py-1', viva ? 'bg-emerald-500/20 text-emerald-300' : 'bg-muted')}>Robô {viva ? 'ligado' : c.extensaoPareada ? 'desligado' : 'não instalado'}</span>
                    <span className={cn('rounded-full px-2.5 py-1', c.telegram ? 'bg-emerald-500/20 text-emerald-300' : 'bg-muted text-muted-foreground')}>Telegram {c.telegram ? 'ligado' : 'não'}</span>
                    <span className={cn('rounded-full px-2.5 py-1', c.modo === 'real' ? 'bg-red-500/20 text-red-300' : c.modo === 'ensaio' ? 'bg-sky-500/20 text-sky-300' : 'bg-muted')}>{c.modo === 'real' ? 'enviando' : c.modo}</span>
                    {c.papel === 'cliente' && c.inicio.concluidoEm == null && <span className="rounded-full bg-amber-500/20 px-2.5 py-1 text-amber-300">Configuração: tela {c.inicio.passo + 1} de {TELAS_INICIO}</span>}
                    {c.papel === 'cliente' && c.inicio.concluidoEm != null && c.inicio.acompanhadoEm == null && <span className="rounded-full bg-sky-500/20 px-2.5 py-1 text-sky-300">Passo a passo: tela {c.inicio.passo + 1} de {TELAS_INICIO}</span>}
                    {!c.assinaturaValida && <span className="rounded-full bg-red-500/20 px-2.5 py-1 text-red-300">{c.ativo ? 'vencido' : 'bloqueado'}</span>}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-6">
                  <div><div className="text-xs text-muted-foreground">Buscas ativas</div>{c.buscas}</div>
                  <div><div className="text-xs text-muted-foreground">Enviados hoje</div>{c.enviadosHoje}</div>
                  <div><div className="text-xs text-muted-foreground">Enviados (total)</div>{c.resumo.enviados}</div>
                  <div><div className="text-xs text-muted-foreground">Responderam</div>{c.resumo.responderam}</div>
                  <div><div className="text-xs text-muted-foreground">Taxa</div>{c.resumo.taxaResposta == null ? '—' : `${Math.round(c.resumo.taxaResposta * 100)}%`}</div>
                  <div><div className="text-xs text-muted-foreground">Na fila</div>{c.resumo.porStatus.fila}</div>
                </div>
                {c.diagnostico.problemas.length > 1 && (
                  <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {c.diagnostico.problemas.map((t) => (
                      <li key={t}>· {t}</li>
                    ))}
                  </ul>
                )}
                {c.ultimoErro && <p className="flex items-start gap-2 text-xs text-amber-300"><AlertTriangle className="mt-0.5 size-3 shrink-0" /> {c.ultimoErro}</p>}
                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 text-sm">
                  <Link href={c.papel === 'admin' ? '/olx' : `/olx?c=${encodeURIComponent(c.id)}`} className="rounded-md border border-border px-3 py-1.5">{c.papel === 'admin' ? 'Abrir meu painel' : 'Abrir o painel'}</Link>
                  {c.papel === 'cliente' && (
                    <>
                      <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        Pago até
                        <input type="date" className="h-8 rounded-md border border-border bg-background px-2 text-sm text-foreground" defaultValue={paraCampo(c.ativoAte)} onBlur={(e) => e.target.value !== paraCampo(c.ativoAte) && patch({ id: c.id, acao: 'editar', ativoAte: e.target.value })} />
                      </label>
                      <Button size="sm" variant="outline" onClick={async () => { const escolhida = window.prompt(`Senha nova para ${c.email} (${MIN_SENHA} caracteres ou mais; vazio = sortear uma)`, ''); if (escolhida == null) return; const j = await patch({ id: c.id, acao: 'redefinirSenha', senha: escolhida.trim() }); if (j.senha) setSenha({ email: c.email, senha: j.senha }); }}>
                        <KeyRound className="size-4" /> Nova senha
                      </Button>
                      {c.extensaoPareada && <Button size="sm" variant="ghost" onClick={() => window.confirm('Desligar a extensão pareada deste cliente? Será preciso entrar de novo pelo ícone da extensão.') && patch({ id: c.id, acao: 'desparear' })}><Unplug className="size-4" /> Desligar extensão</Button>}
                      <Button size="sm" variant={c.ativo ? 'ghost' : 'default'} className={c.ativo ? 'text-red-300' : ''} onClick={() => window.confirm(c.ativo ? `Bloquear ${c.nome}? O robô para e o acesso deixa de funcionar.` : `Desbloquear ${c.nome}?`) && patch({ id: c.id, acao: 'editar', ativo: !c.ativo })}>
                        {c.ativo ? 'Bloquear' : 'Desbloquear'}
                      </Button>
                    </>
                  )}
                </div>
                {c.papel === 'cliente' && (
                  <div className="space-y-2">
                    <RecadosEnviados itens={recados.filter((m) => m.clienteId === c.id && m.relatoId == null).slice(0, 3)} />
                    <EscreverRecado clienteId={c.id} rotulo="Mandar recado" aoEnviar={lerRecados} />
                  </div>
                )}
                {c.papel === 'cliente' && (
                  <input className={cn(campo, 'text-xs')} placeholder="Notas" defaultValue={c.notas} onBlur={(e) => e.target.value !== c.notas && patch({ id: c.id, acao: 'editar', notas: e.target.value })} />
                )}
              </div>
            );
          })}
          {linhas.length === 0 && <p className="text-sm text-muted-foreground">Nenhum cliente ainda.</p>}
        </section>
      )}
      <Assistente aba="Admin" api={(c) => `/olx/api/${c}`} />
    </main>
  );
}

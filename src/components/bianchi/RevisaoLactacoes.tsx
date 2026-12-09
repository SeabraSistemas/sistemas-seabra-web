'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { GraficoLactacoes } from './GraficoLactacoes';
import {
  PROPRIEDADE_BIANCHI,
  type DetalheAnimal,
  type Par,
  controlesDa,
  formatarData,
  formatarNumero,
  montarPares,
  partosDa,
  revisaoDesfazivel,
} from '@/lib/bianchi/pares';

type ItemAnimal = {
  animal_id: number;
  numero_animal: string;
  nome_animal: string | null;
  status: string;
  categoria: string | null;
  pendentes: number;
  certas: number;
  para_unir: number;
};

const ORIGEM: Record<string, string> = {
  DEFINITIVO_FILHO: 'Parto registrado',
  INFERIDO_GAP: 'Intervalo entre controles',
  INFERIDO_GAP_FINAL: 'Intervalo entre controles',
  SOMENTE_ESTIMATIVA: 'Estimativa',
  MANUAL: 'Manual',
};

const CATEGORIA: Record<string, string> = {
  historico: 'Histórico',
  venda: 'Venda',
  obito: 'Óbito',
  lactante: 'Lactante',
  seca: 'Seca',
  'pre-parto': 'Pré-parto',
  pre_parto: 'Pré-parto',
  borrega: 'Borrega',
  ovelha: 'Ovelha',
  descarte: 'Descarte',
};

const botao = {
  solido:
    'inline-flex min-h-11 items-center justify-center rounded-campo bg-ink px-4 text-sm font-semibold text-paper hover:bg-ink-1 disabled:opacity-50',
  contorno:
    'inline-flex min-h-11 items-center justify-center rounded-campo border border-rule-strong bg-paper px-4 text-sm font-semibold text-ink hover:bg-paper-2 disabled:opacity-50',
  leve: 'inline-flex min-h-9 items-center justify-center rounded-campo px-3 text-sm font-medium text-bay underline-offset-2 hover:underline disabled:opacity-50',
};

function mensagemDeErro(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? String(e);
  if (/sem acesso/i.test(msg)) return 'Esta conta não tem acesso à Casa Bianchi.';
  if (/Invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.';
  return msg;
}

export function RevisaoLactacoes({ supabaseUrl, anonKey }: { supabaseUrl: string; anonKey: string }) {
  const supabase: SupabaseClient = useMemo(
    () => createClient(supabaseUrl, anonKey, { auth: { storageKey: 'bianchi-auth', persistSession: true, autoRefreshToken: true } }),
    [supabaseUrl, anonKey],
  );
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s));
    return () => data.subscription.unsubscribe();
  }, [supabase]);

  if (sessao === undefined) {
    return <main className="flex min-h-svh items-center justify-center text-ink-2">Carregando…</main>;
  }
  if (!sessao) return <Login supabase={supabase} />;
  return <Painel supabase={supabase} email={sessao.user.email ?? ''} />;
}

function Login({ supabase }: { supabase: SupabaseClient }) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function entrar(ev: React.FormEvent) {
    ev.preventDefault();
    setErro(null);
    setEnviando(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: senha });
    if (error) {
      setErro(mensagemDeErro(error));
      setEnviando(false);
      return;
    }
    const teste = await supabase.rpc('revisao_lactacao_animais', { p_propriedade_id: PROPRIEDADE_BIANCHI });
    if (teste.error) {
      setErro(mensagemDeErro(teste.error));
      await supabase.auth.signOut({ scope: 'local' });
    }
    setEnviando(false);
  }

  return (
    <main className="flex min-h-svh items-center justify-center px-4 py-10">
      <form onSubmit={entrar} className="w-full max-w-sm rounded-card border border-rule bg-paper p-6 shadow-card sm:p-8">
        <h1 className="text-xl font-semibold text-ink">Casa Bianchi Ovinos</h1>
        <p className="mt-1 text-sm text-ink-2">Revisão de lactações</p>
        <div className="mt-6 flex flex-col gap-3">
          <label htmlFor="email" className="text-sm font-medium text-ink-1">E-mail</label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-h-11 rounded-campo border border-rule-strong bg-paper px-3 text-base"
          />
          <label htmlFor="senha" className="text-sm font-medium text-ink-1">Senha</label>
          <input
            id="senha"
            type="password"
            autoComplete="current-password"
            required
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            className="min-h-11 rounded-campo border border-rule-strong bg-paper px-3 text-base"
          />
          <p className="texto text-xs text-ink-2">Use o mesmo e-mail e a mesma senha do aplicativo.</p>
          {erro && <p className="rounded-campo bg-erro-fundo px-3 py-2 text-sm text-erro">{erro}</p>}
          <button type="submit" disabled={enviando} className={`${botao.solido} mt-2 w-full`}>
            {enviando ? 'Entrando…' : 'Entrar'}
          </button>
        </div>
      </form>
    </main>
  );
}

type Filtro = 'pendentes' | 'certas' | 'unir' | 'todos';

const FILTROS: { f: Filtro; rotulo: string }[] = [
  { f: 'pendentes', rotulo: 'A conferir' },
  { f: 'certas', rotulo: 'Certas' },
  { f: 'unir', rotulo: 'Para unir' },
  { f: 'todos', rotulo: 'Todos' },
];

function Painel({ supabase, email }: { supabase: SupabaseClient; email: string }) {
  const [animais, setAnimais] = useState<ItemAnimal[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>('pendentes');
  const [busca, setBusca] = useState('');
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const [det, setDet] = useState<DetalheAnimal | null>(null);
  const [ocupado, setOcupado] = useState(false);
  // Animal pedido por último: resposta atrasada de outro animal é descartada.
  const pedidoRef = useRef<number | null>(null);

  const carregarLista = useCallback(async () => {
    const { data, error } = await supabase.rpc('revisao_lactacao_animais', { p_propriedade_id: PROPRIEDADE_BIANCHI });
    if (error) {
      setErro(mensagemDeErro(error));
      return null;
    }
    const lista = (data ?? []) as ItemAnimal[];
    setAnimais(lista);
    return lista;
  }, [supabase]);

  const carregarAnimal = useCallback(
    async (id: number) => {
      pedidoRef.current = id;
      const { data, error } = await supabase.rpc('revisao_lactacao_animal', {
        p_propriedade_id: PROPRIEDADE_BIANCHI,
        p_animal_id: id,
      });
      if (pedidoRef.current !== id) return;
      if (error) {
        setErro(mensagemDeErro(error));
        return;
      }
      setDet(data as DetalheAnimal);
    },
    [supabase],
  );

  const selecionar = useCallback(
    (id: number) => {
      setSelecionado(id);
      setDet(null);
      carregarAnimal(id);
    },
    [carregarAnimal],
  );

  // Primeira carga: lista e o primeiro animal com par a conferir.
  useEffect(() => {
    let ativo = true;
    supabase
      .rpc('revisao_lactacao_animais', { p_propriedade_id: PROPRIEDADE_BIANCHI })
      .then(({ data, error }) => {
        if (!ativo) return;
        if (error) {
          setErro(mensagemDeErro(error));
          return;
        }
        const lista = (data ?? []) as ItemAnimal[];
        setAnimais(lista);
        const primeiro = lista.find((a) => a.pendentes > 0) ?? lista[0];
        if (primeiro) selecionar(primeiro.animal_id);
      });
    return () => {
      ativo = false;
    };
  }, [supabase, selecionar]);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (animais ?? []).filter((a) => {
      if (filtro === 'pendentes' && a.pendentes === 0) return false;
      if (filtro === 'certas' && a.certas === 0) return false;
      if (filtro === 'unir' && a.para_unir === 0) return false;
      if (!q) return true;
      return a.numero_animal.toLowerCase().includes(q) || (a.nome_animal ?? '').toLowerCase().includes(q);
    });
  }, [animais, filtro, busca]);

  const totais = useMemo(
    () => ({
      pendentes: (animais ?? []).reduce((s, a) => s + a.pendentes, 0),
      certas: (animais ?? []).reduce((s, a) => s + a.certas, 0),
      paraUnir: (animais ?? []).reduce((s, a) => s + a.para_unir, 0),
      animaisPendentes: (animais ?? []).filter((a) => a.pendentes > 0).length,
    }),
    [animais],
  );

  const indice = filtrados.findIndex((a) => a.animal_id === selecionado);
  const irPara = (delta: number) => {
    const alvo = filtrados[indice + delta];
    if (alvo) selecionar(alvo.animal_id);
  };
  const proximoPendente = () => {
    const lista = animais ?? [];
    const pos = lista.findIndex((a) => a.animal_id === selecionado);
    const alvo = [...lista.slice(pos + 1), ...lista.slice(0, Math.max(pos, 0))].find((a) => a.pendentes > 0);
    if (alvo) selecionar(alvo.animal_id);
  };

  async function executar(fn: () => PromiseLike<{ error: unknown }>): Promise<boolean> {
    setOcupado(true);
    setErro(null);
    const { error } = await fn();
    if (error) setErro(mensagemDeErro(error));
    await carregarLista();
    if (pedidoRef.current != null) await carregarAnimal(pedidoRef.current);
    setOcupado(false);
    return !error;
  }

  const marcarOk = (par: Par) =>
    executar(() => supabase.rpc('revisao_lactacao_marcar_ok', { p_lactacao_id: par.atual.id, p_prox_lactacao_id: par.proxima.id }));
  // Só MARCA para unir: a união de verdade roda depois, em lote, quando a
  // conferência da fazenda terminar.
  const unir = (par: Par) =>
    executar(() => supabase.rpc('revisao_lactacao_marcar_unir', { p_lactacao_id: par.atual.id, p_prox_lactacao_id: par.proxima.id }));
  const salvarObservacao = (par: Par, texto: string) =>
    executar(() =>
      supabase.rpc('revisao_lactacao_salvar_observacao', {
        p_lactacao_id: par.atual.id,
        p_prox_lactacao_id: par.proxima.id,
        p_texto: texto,
      }),
    );
  const desfazer = (revisaoId: number) => executar(() => supabase.rpc('revisao_lactacao_desfazer', { p_revisao_id: revisaoId }));

  return (
    <div className="min-h-svh">
      <header className="sticky top-0 z-10 border-b border-rule bg-paper">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <div>
            <h1 className="text-base font-semibold text-ink">Casa Bianchi Ovinos · Revisão de lactações</h1>
            <p className="text-xs text-ink-2">{email}</p>
          </div>
          <div className="flex min-w-64 flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-aviso" /><strong>{totais.pendentes}</strong> <span className="text-ink-2">a conferir</span></span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-sage" /><strong>{totais.certas}</strong> <span className="text-ink-2">certas</span></span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-bay-600" /><strong>{totais.paraUnir}</strong> <span className="text-ink-2">para unir</span></span>
              <span className="text-ink-2">· {totais.animaisPendentes} animais pendentes</span>
            </div>
            {(() => {
              const tot = totais.pendentes + totais.certas + totais.paraUnir || 1;
              return (
                <div className="flex h-2 w-full max-w-md overflow-hidden rounded-pill bg-aviso-fundo" title="Progresso da conferência">
                  <div className="bg-sage" style={{ width: `${(totais.certas / tot) * 100}%` }} />
                  <div className="bg-bay-600" style={{ width: `${(totais.paraUnir / tot) * 100}%` }} />
                </div>
              );
            })()}
          </div>
          <button className={`${botao.leve} ml-auto`} onClick={() => supabase.auth.signOut({ scope: 'local' })}>
            Sair
          </button>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-4 px-4 py-4 lg:grid-cols-[280px_1fr]">
        <aside className="rounded-card border border-rule bg-paper p-3 lg:sticky lg:top-20 lg:max-h-[calc(100svh-6rem)] lg:overflow-hidden lg:flex lg:flex-col">
          <input
            placeholder="Buscar número ou nome"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="min-h-10 w-full rounded-campo border border-rule-strong bg-paper px-3 text-sm"
          />
          <div className="mt-2 flex flex-wrap gap-1 text-xs">
            {FILTROS.map(({ f, rotulo }) => (
              <button
                key={f}
                onClick={() => setFiltro(f)}
                className={`rounded-pill px-2.5 py-1.5 font-medium ${filtro === f ? 'bg-ink text-paper' : 'bg-paper-1 text-ink-1 hover:bg-paper-2'}`}
              >
                {rotulo}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-2">{filtrados.length} animais</p>
          <ul className="mt-1 max-h-72 overflow-y-auto lg:max-h-none lg:flex-1">
            {animais === null && <li className="p-2 text-sm text-ink-2">Carregando…</li>}
            {filtrados.map((a) => (
              <li key={a.animal_id}>
                <button
                  onClick={() => selecionar(a.animal_id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-campo border-l-4 px-2 py-2 text-left text-sm ${
                    a.pendentes > 0 ? 'border-aviso' : a.para_unir > 0 ? 'border-bay-600' : 'border-sage'
                  } ${a.animal_id === selecionado ? 'bg-paper-2 ring-1 ring-rule-strong' : 'hover:bg-paper-1'}`}
                >
                  <span>
                    <span className="font-semibold">{a.numero_animal}</span>
                    {a.nome_animal && <span className="text-ink-2"> · {a.nome_animal}</span>}
                    {a.status !== 'ativo' && <span className="text-ink-2"> · fora do rebanho</span>}
                  </span>
                  <span className="flex shrink-0 gap-1">
                    {a.pendentes > 0 && (
                      <span className="rounded-pill bg-aviso-fundo px-2 text-xs font-semibold text-aviso" title="Pares a conferir">{a.pendentes}</span>
                    )}
                    {a.certas > 0 && (
                      <span className="rounded-pill bg-sage-100 px-2 text-xs font-semibold text-sage" title="Marcadas como certas">✓ {a.certas}</span>
                    )}
                    {a.para_unir > 0 && (
                      <span className="rounded-pill bg-bay-50 px-2 text-xs font-semibold text-bay" title="Marcadas para unir">⇢ {a.para_unir}</span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <main className="min-w-0">
          {erro && <p className="mb-3 rounded-campo bg-erro-fundo px-3 py-2 text-sm text-erro">{erro}</p>}
          {!det && selecionado != null && <p className="text-ink-2">Carregando animal…</p>}
          {det && (
            <FichaAnimal
              det={det}
              ocupado={ocupado}
              onOk={marcarOk}
              onUnir={unir}
              onDesfazer={desfazer}
              onSalvarObservacao={salvarObservacao}
              onAnterior={indice > 0 ? () => irPara(-1) : undefined}
              onProximo={indice >= 0 && indice < filtrados.length - 1 ? () => irPara(1) : undefined}
              onProximoPendente={totais.pendentes > 0 ? proximoPendente : undefined}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export function FichaAnimal({
  det,
  ocupado,
  onOk,
  onUnir,
  onDesfazer,
  onSalvarObservacao,
  onAnterior,
  onProximo,
  onProximoPendente,
}: {
  det: DetalheAnimal;
  ocupado: boolean;
  onOk: (p: Par) => void;
  onUnir: (p: Par) => void;
  onDesfazer: (id: number) => void;
  onSalvarObservacao?: (p: Par, texto: string) => Promise<boolean>;
  onAnterior?: () => void;
  onProximo?: () => void;
  onProximoPendente?: () => void;
}) {
  const pares = montarPares(det);
  const ultima = revisaoDesfazivel(det);
  const lacts = [...det.lactacoes].sort((a, b) => a.inicio.localeCompare(b.inicio));
  const primeiroPendente = pares.find((p) => !p.revisao);
  const partos = partosDa(det.crias);
  const criasTe = det.crias.filter((c) => c.te).length;
  const unidas = det.revisoes.filter((r) => r.decisao === 'unida');
  const a = det.animal;

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-card border border-rule bg-paper p-4 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold text-ink">
              {a.numero}
              {a.nome && <span className="text-lg font-normal text-ink-1"> · {a.nome}</span>}
            </h2>
            <p className="mt-1 text-sm text-ink-2">
              {[
                a.categoria ? (CATEGORIA[a.categoria] ?? a.categoria) : null,
                a.status === 'ativo' ? 'No rebanho' : 'Fora do rebanho',
                a.raca,
                a.nascimento ? `nascida em ${formatarData(a.nascimento)}` : null,
                `${partos.length} ${partos.length === 1 ? 'parto registrado' : 'partos registrados'}`,
                criasTe ? `${criasTe} ${criasTe === 1 ? 'cria' : 'crias'} de transferência de embrião (doadora)` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <div className="flex gap-2">
            <button className={botao.contorno} disabled={!onAnterior} onClick={onAnterior}>← Anterior</button>
            <button className={botao.contorno} disabled={!onProximo} onClick={onProximo}>Próximo →</button>
          </div>
        </div>
        <div className="mt-4">
          <GraficoLactacoes det={det} par={primeiroPendente ?? null} />
        </div>
      </section>

      {pares.length === 0 && unidas.length === 0 && (
        <p className="rounded-card border border-rule bg-paper p-4 text-sm text-ink-1">Nenhum par a conferir neste animal.</p>
      )}

      {pares.map((p) => {
        const n = lacts.findIndex((l) => l.id === p.atual.id) + 1;
        return (
          <section
            key={`${p.atual.id}-${p.proxima.id}`}
            className={`rounded-card border border-l-8 p-4 ${
              !p.revisao
                ? 'border-aviso bg-paper shadow-card'
                : p.revisao.decisao === 'ok'
                  ? 'border-sage bg-sage-100/40'
                  : 'border-bay-600 bg-bay-50/60'
            }`}
          >
            <h3 className="flex flex-wrap items-center gap-2 font-semibold text-ink">
              L{n} → L{n + 1}
              {!p.revisao && <span className="rounded-pill bg-aviso-fundo px-2 py-0.5 text-xs font-semibold text-aviso">A conferir</span>}
              {p.revisao?.decisao === 'ok' && <span className="rounded-pill bg-sage px-2 py-0.5 text-xs font-semibold text-paper">✓ Está certa</span>}
              {p.revisao?.decisao === 'unir' && <span className="rounded-pill bg-bay-600 px-2 py-0.5 text-xs font-semibold text-paper">⇢ Marcada para unir</span>}
              {p.revisao && (
                <span className="text-xs font-normal text-ink-2">
                  {p.revisao.por ? `por ${p.revisao.por} ` : ''}em {formatarData(p.revisao.em)}
                </span>
              )}
            </h3>
            {!p.revisao && (
              <div
                className={`mt-3 rounded-card border-l-4 p-3 ${p.indicador.nivel === 'certa' ? 'border-sage bg-sage-100' : 'border-aviso bg-aviso-fundo'}`}
              >
                <p className="font-semibold text-ink">{p.indicador.titulo}</p>
                <p className="texto mt-1 text-sm text-ink-1">{p.indicador.motivo}</p>
                {p.teEntre > 0 && (
                  <p className="texto mt-1 text-xs text-ink-2">
                    Nesse intervalo nasceram {p.teEntre} {p.teEntre === 1 ? 'cria' : 'crias'} de transferência de embrião, de receptoras. Não contam como parto desta ovelha.
                  </p>
                )}
              </div>
            )}
            <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <Linha rotulo={`L${n}`} valor={`${formatarData(p.atual.inicio)} a ${formatarData(p.atual.fim)} · ${p.atual.dias ?? '–'} dias · ${formatarNumero(p.atual.total, 0)} L`} />
              <Linha rotulo={`L${n + 1}`} valor={`${formatarData(p.proxima.inicio)} a ${formatarData(p.proxima.fim)} · ${p.proxima.dias ?? '–'} dias · ${formatarNumero(p.proxima.total, 0)} L`} />
              <Linha rotulo={`Último controle da L${n}`} valor={p.ultimoControle ? `${formatarData(p.ultimoControle.data)} · ${formatarNumero(p.ultimoControle.litros, 2)} L` : '–'} />
              <Linha rotulo={`Primeiro controle da L${n + 1}`} valor={p.primeiroControle ? `${formatarData(p.primeiroControle.data)} · ${formatarNumero(p.primeiroControle.litros, 2)} L` : '–'} />
              <Linha rotulo="Intervalo entre os dois controles" valor={p.diasEntreControles != null ? `${p.diasEntreControles} dias` : '–'} forte />
              <Linha
                rotulo="Parto da ovelha entre as duas"
                valor={
                  p.partosEntre.length
                    ? p.partosEntre.map((pt) => `${formatarData(pt.data)} (${pt.crias.length === 1 ? 'cria' : 'crias'} ${pt.crias.join(', ')})`).join('; ')
                    : 'Nenhum'
                }
                forte
              />
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              {p.revisao ? (
                <button className={botao.leve} disabled={ocupado} onClick={() => onDesfazer(p.revisao!.id)}>
                  Desfazer marcação
                </button>
              ) : (
                <>
                  <button className={botao.contorno} disabled={ocupado} onClick={() => onOk(p)}>
                    ✓ Está certa
                  </button>
                  <button className={botao.solido} disabled={ocupado} onClick={() => onUnir(p)} title="Só marca. A união é feita depois, quando a conferência da fazenda terminar.">
                    ⇢ Marcar para unir com a próxima
                  </button>
                </>
              )}
            </div>
            <CampoObservacao
              key={`obs-${p.atual.id}-${p.proxima.id}-${p.observacao?.em ?? ''}`}
              par={p}
              ocupado={ocupado}
              onSalvar={onSalvarObservacao}
            />
          </section>
        );
      })}

      {unidas.length > 0 && (
        <section className="rounded-card border border-rule bg-paper p-4">
          <h3 className="font-semibold text-ink">Lactações unidas neste animal</h3>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {unidas.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2">
                <span>
                  A lactação de {formatarData(r.inicio)} foi unida com a de {formatarData(r.prox_inicio)} em {formatarData(r.em)}.
                </span>
                {ultima?.id === r.id && (
                  <button className={botao.leve} disabled={ocupado} onClick={() => onDesfazer(r.id)}>
                    Desfazer
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {!primeiroPendente && onProximoPendente && (
        <div>
          <button className={botao.solido} onClick={onProximoPendente}>Próximo animal a conferir →</button>
        </div>
      )}

      <section className="rounded-card border border-rule bg-paper p-4">
        <h3 className="font-semibold text-ink">Todas as lactações e controles</h3>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-rule text-left text-xs text-ink-2">
                <th className="py-2 pr-3">Lactação</th>
                <th className="py-2 pr-3">Início</th>
                <th className="py-2 pr-3">Fim</th>
                <th className="py-2 pr-3 text-right">Dias</th>
                <th className="py-2 pr-3 text-right">Total (L)</th>
                <th className="py-2 pr-3 text-right">Média corrigida</th>
                <th className="py-2">Início marcado por</th>
              </tr>
            </thead>
            <tbody>
              {lacts.map((l, i) => (
                <tr key={l.id} className="border-b border-rule align-top">
                  <td className="py-2 pr-3 font-semibold">L{i + 1}</td>
                  <td className="py-2 pr-3">{formatarData(l.inicio)}</td>
                  <td className="py-2 pr-3">{formatarData(l.fim)}</td>
                  <td className="py-2 pr-3 text-right">{l.dias ?? '–'}</td>
                  <td className="py-2 pr-3 text-right">{formatarNumero(l.total, 0)}</td>
                  <td className="py-2 pr-3 text-right">{formatarNumero(l.media_corrigida, 2)}</td>
                  <td className="py-2">
                    {ORIGEM[l.metodo ?? ''] ?? 'Aplicativo'}
                    <details className="mt-1">
                      <summary className="cursor-pointer text-xs text-bay">{controlesDa(l, det.controles).length} controles</summary>
                      <ul className="mt-1 text-xs text-ink-1">
                        {controlesDa(l, det.controles).map((c) => (
                          <li key={c.data}>
                            {formatarData(c.data)} · {formatarNumero(c.litros, 2)} L
                          </li>
                        ))}
                      </ul>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function CampoObservacao({
  par,
  ocupado,
  onSalvar,
}: {
  par: Par;
  ocupado: boolean;
  onSalvar?: (p: Par, texto: string) => Promise<boolean>;
}) {
  const salvo = par.observacao?.texto ?? '';
  const [texto, setTexto] = useState(salvo);
  const mudou = texto.trim() !== salvo.trim();
  return (
    <div className="mt-4 border-t border-rule pt-3">
      <label className="text-xs font-semibold text-ink-1" htmlFor={`obs-${par.atual.id}-${par.proxima.id}`}>
        Observação
      </label>
      <textarea
        id={`obs-${par.atual.id}-${par.proxima.id}`}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        maxLength={4000}
        rows={2}
        placeholder="Controles que faltam, datas, qualquer observação"
        className="mt-1 w-full rounded-campo border border-rule-strong bg-paper px-3 py-2 text-sm text-ink"
      />
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <button
          className={botao.contorno}
          disabled={ocupado || !mudou || !onSalvar}
          onClick={() => onSalvar?.(par, texto)}
        >
          {salvo && !texto.trim() ? 'Apagar observação' : 'Salvar observação'}
        </button>
        {par.observacao && !mudou && (
          <span className="text-xs text-ink-2">
            Salva{par.observacao.por ? ` por ${par.observacao.por}` : ''} em {formatarData(par.observacao.em)}
          </span>
        )}
        {mudou && <span className="text-xs text-aviso">Não salva</span>}
      </div>
    </div>
  );
}

function Linha({ rotulo, valor, forte }: { rotulo: string; valor: string; forte?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-ink-2">{rotulo}</dt>
      <dd className={forte ? 'font-semibold text-ink' : 'text-ink-1'}>{valor}</dd>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Ban, Bike, Car, CircleCheck, Clock, Download, ExternalLink, Home, Loader2, MessageCircle, Package, Search, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { campo, Etiquetas, exemploDaCategoria, FaixaLivre, Numero, OndeBuscar, OQueBuscar, Rotulo, Variacoes } from '@/components/olx/campos';
import { CATEGORIAS, descreverBusca, filtrosVazios, nomeAutomatico } from '@/lib/olx/busca-url';
import { ARQUIVO_EXTENSAO, LOJA_EXTENSAO, VERSAO_ATUAL_EXTENSAO } from '@/lib/olx/extensao';
import { renderizar, variaveisDesconhecidas } from '@/lib/olx/mensagem';
import { HORA_HUMANA_FIM, HORA_HUMANA_INICIO, REGRAS_VAZIAS, TELAS_INICIO, type Busca, type CategoriaOlx, type Config, type FiltrosBusca, type Regras } from '@/lib/olx/tipos';

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const horas = (de: number, ate: number) => Array.from({ length: ate - de + 1 }, (_, i) => de + i);

const OPCOES_CATEGORIA: { k: CategoriaOlx; rotulo: string; Icone: typeof Car }[] = [
  { k: 'carros', rotulo: 'Carros', Icone: Car },
  { k: 'motos', rotulo: 'Motos', Icone: Bike },
  { k: 'caminhoes', rotulo: 'Caminhões', Icone: Truck },
  { k: 'imoveis', rotulo: 'Imóveis', Icone: Home },
  { k: 'todas', rotulo: 'Outro produto', Icone: Package },
];

/** Os três ritmos da configuração guiada; o resto (intervalo entre envios) fica no padrão e muda no painel. */
const RITMOS = [
  { dia: 10, hora: 3, rotulo: 'Devagar' },
  { dia: 15, hora: 4, rotulo: 'Normal' },
  { dia: 20, hora: 5, rotulo: 'Mais' },
];

/** As buscas que a configuração guiada mexe: a primeira busca montada e ligada de cada categoria, na ordem dos cartões. */
function geridas(c: Config): Busca[] {
  return OPCOES_CATEGORIA.map(({ k }) => c.buscas.find((b) => b.ativa && b.montada?.categoria === k)).filter((b): b is Busca => b != null);
}

/** Busca nova da categoria; com outra já marcada, herda dela o lugar e as escolhas que valem para todas. */
function novaBusca(categoria: CategoriaOlx, base: Busca | undefined): Busca {
  const montada: FiltrosBusca = { ...filtrosVazios(categoria), ufs: base?.montada?.ufs ?? [], municipios: base?.montada?.municipios ?? [] };
  return {
    id: `busca${Date.now().toString(36)}${categoria}`,
    nome: nomeAutomatico(montada),
    ativa: true,
    montada,
    url: '',
    urls: [],
    maxPaginas: 2,
    regras: {
      ...REGRAS_VAZIAS,
      apenasParticular: base?.regras.apenasParticular ?? true,
      idadeMaxDias: base ? base.regras.idadeMaxDias : 7,
      palavrasProibidas: base?.regras.palavrasProibidas ?? [],
    },
    mensagens: [],
  };
}

/** Muda os campos da busca e, se o nome ainda é o automático, o nome junto. */
function comFiltro(y: Busca, p: Partial<FiltrosBusca>): Busca {
  if (!y.montada) return y;
  const montada = { ...y.montada, ...p };
  const automatico = !y.nome.trim() || y.nome === 'Nova busca' || y.nome === nomeAutomatico(y.montada);
  return { ...y, montada, nome: automatico ? nomeAutomatico(montada) : y.nome };
}

/** Sem nenhuma categoria marcada: religa a primeira busca montada que existir, ou começa por carros. */
function comBusca(c: Config): Config {
  if (geridas(c).length > 0) return c;
  const parada = c.buscas.find((b) => b.montada);
  if (parada) return { ...c, buscas: c.buscas.map((b) => (b.id === parada.id ? { ...b, ativa: true } : b)) };
  return { ...c, buscas: [novaBusca('carros', undefined), ...c.buscas] };
}

/**
 * Primeiro acesso: uma pergunta por tela, com Voltar e Próximo, até o robô estar pronto. Cada Próximo grava a
 * configuração e a tela em que a pessoa está (fechou a aba, volta ali). O robô só trabalha depois da última tela.
 * Cada categoria marcada é uma busca; lugar, palavras excluídas e "só particular" valem para todas.
 */
export function ConfiguracaoGuiada({
  inicial,
  conectada,
  recarregar,
  salvar,
  concluir,
}: {
  inicial: Config;
  /** A extensão entrou nesta conta e deu sinal há pouco. */
  conectada: boolean;
  recarregar: () => void;
  salvar: (c: Config) => Promise<boolean>;
  concluir: (c: Config) => Promise<boolean>;
}) {
  const [c, setC] = useState(() => comBusca(inicial));
  // Busca que já existia é desligada ao desmarcar a categoria (guarda o histórico); a criada aqui é apagada.
  const [existentes] = useState(() => new Set(inicial.buscas.map((b) => b.id)));
  const [passo, setPasso] = useState(() => Math.min(Math.max(inicial.inicio.passo, 0), TELAS_INICIO - 1));
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const g = geridas(c);
  const primeiraBusca = g[0];
  const r = c.ritmo;
  const algumTemAno = g.some((b) => CATEGORIAS[(b.montada as FiltrosBusca).categoria].temAno);
  const rotuloDe = (b: Busca) => OPCOES_CATEGORIA.find((o) => o.k === b.montada?.categoria)?.rotulo ?? '';

  // Na tela da extensão, o painel confere a cada 5 s se ela já entrou.
  useEffect(() => {
    if (passo !== 5 || conectada) return;
    const t = setInterval(recarregar, 5_000);
    return () => clearInterval(t);
  }, [passo, conectada, recarregar]);

  const mexer = (f: (x: Config) => Config) => {
    setC(f);
    setErro(null);
  };
  const naBusca = (id: string, f: (b: Busca) => Busca) => mexer((x) => ({ ...x, buscas: x.buscas.map((y) => (y.id === id ? f(y) : y)) }));
  const emTodas = (f: (b: Busca) => Busca) =>
    mexer((x) => {
      const ids = new Set(geridas(x).map((y) => y.id));
      return { ...x, buscas: x.buscas.map((y) => (ids.has(y.id) ? f(y) : y)) };
    });
  const filtroDe = (id: string, p: Partial<FiltrosBusca>) => naBusca(id, (y) => comFiltro(y, p));
  const regraDe = (id: string, p: Partial<Regras>) => naBusca(id, (y) => ({ ...y, regras: { ...y.regras, ...p } }));
  const regraTodas = (p: Partial<Regras>) => emTodas((y) => ({ ...y, regras: { ...y.regras, ...p } }));
  /** O lugar é um só: a mudança feita na primeira busca vai igual para as outras. */
  const lugar = (p: Partial<FiltrosBusca>) => {
    const base = { ...(primeiraBusca?.montada as FiltrosBusca), ...p };
    emTodas((y) => comFiltro(y, { ufs: base.ufs, municipios: base.municipios }));
  };
  const ritmo = (p: Partial<Config['ritmo']>) => mexer((x) => ({ ...x, ritmo: { ...x.ritmo, ...p } }));

  /** Marca ou desmarca a categoria. Religar traz de volta a busca guardada, com o lugar e as palavras de agora. */
  const alternar = (k: CategoriaOlx) =>
    mexer((x) => {
      const atuais = geridas(x);
      const atual = atuais.find((y) => y.montada?.categoria === k);
      if (atual) {
        return { ...x, buscas: existentes.has(atual.id) ? x.buscas.map((y) => (y.id === atual.id ? { ...y, ativa: false } : y)) : x.buscas.filter((y) => y.id !== atual.id) };
      }
      const base = atuais[0];
      const guardada = x.buscas.find((y) => !y.ativa && y.montada?.categoria === k);
      if (!guardada) return { ...x, buscas: [...x.buscas, novaBusca(k, base)] };
      const religada = (y: Busca): Busca => {
        const ligada = { ...y, ativa: true };
        if (!base?.montada) return ligada;
        const comLugar = comFiltro(ligada, { ufs: base.montada.ufs, municipios: base.montada.municipios });
        return { ...comLugar, regras: { ...comLugar.regras, palavrasProibidas: base.regras.palavrasProibidas, apenasParticular: base.regras.apenasParticular } };
      };
      return { ...x, buscas: x.buscas.map((y) => (y.id === guardada.id ? religada(y) : y)) };
    });

  function problema(): string | null {
    const nomeado = (b: Busca, t: string) => (g.length > 1 ? `${rotuloDe(b)}: ${t.charAt(0).toLowerCase()}${t.slice(1)}` : t);
    if (passo === 0 && g.length === 0) return 'Marque pelo menos uma categoria.';
    if (passo === 0) {
      const semTermo = g.find((b) => b.montada?.categoria === 'todas' && !b.montada.termo.trim());
      if (semTermo) return nomeado(semTermo, 'Escreva o que buscar.');
    }
    if (passo === 1 && g.some((b) => (b.montada?.ufs.length ?? 0) === 0)) return 'Marque pelo menos um estado.';
    if (passo === 2) {
      for (const b of g) {
        const x = b.regras;
        if (x.precoMin != null && x.precoMax != null && x.precoMin > x.precoMax) return nomeado(b, 'O preço inicial está acima do final.');
        if (x.anoMin != null && x.anoMax != null && x.anoMin > x.anoMax) return nomeado(b, 'O ano inicial está acima do final.');
      }
    }
    if (passo === 3 && !c.mensagensPadrao.some((t) => t.trim())) return 'Escreva a mensagem.';
    if (passo === 3 && c.mensagensPadrao.some((t) => variaveisDesconhecidas(t).length > 0)) return 'A mensagem tem uma variável que não existe.';
    if (passo === 4 && !RITMOS.some((x) => x.dia === r.maxPorDia)) return 'Escolha quantas mensagens por dia.';
    if (passo === 4 && r.diasSemana.length === 0) return 'Marque pelo menos um dia.';
    if (passo === 5 && !conectada) return 'A extensão ainda não entrou nesta conta.';
    return null;
  }

  async function proximo() {
    const p = problema();
    if (p) return setErro(p);
    setOcupado(true);
    const n = { ...c, mensagensPadrao: c.mensagensPadrao.filter((t) => t.trim()), inicio: { passo: passo + 1, concluidoEm: null } };
    const ok = await salvar(n);
    setOcupado(false);
    if (!ok) return setErro('Não consegui salvar. Tente de novo.');
    setC(n);
    setErro(null);
    setPasso(passo + 1);
  }

  async function terminar() {
    setOcupado(true);
    // Conta nova chega aqui em ensaio (o padrão) e sai buscando. Quem já enviava de verdade antes desta configuração
    // continua como estava: se tinha pausado, segue pausado até retomar no painel (não volta a enviar sozinho).
    const ok = await concluir({ ...c, pausado: c.modoSimulado ? false : c.pausado, inicio: { passo, concluidoEm: Date.now() } });
    setOcupado(false);
    if (!ok) setErro('Não consegui salvar. Tente de novo.');
  }

  const titulo = ['O que você quer prospectar na OLX?', 'Onde?', algumTemAno ? 'Preço, ano e km' : 'Faixa de preço', 'Sua mensagem', 'Quantas mensagens por dia?', 'Ligar o robô no seu Chrome', 'Tudo pronto'][passo];
  const primeira = c.mensagensPadrao.find((t) => t.trim()) ?? '';
  const exemplo = exemploDaCategoria(primeiraBusca?.montada?.categoria);
  const cabecalho = (b: Busca) => {
    if (g.length < 2) return null;
    const o = OPCOES_CATEGORIA.find((x) => x.k === b.montada?.categoria);
    return o ? (
      <div className="flex items-center gap-2 text-sm font-medium">
        <o.Icone className="size-4" /> {o.rotulo}
      </div>
    ) : null;
  };

  return (
    <section className="mx-auto max-w-2xl space-y-5 rounded-xl border border-border bg-card p-5 sm:p-7">
      <div className="space-y-2">
        <div className="text-xs text-muted-foreground">
          Tela {passo + 1} de {TELAS_INICIO}
        </div>
        <div className="h-1 rounded-full bg-muted">
          <div className="h-1 rounded-full bg-foreground transition-all" style={{ width: `${Math.round(((passo + 1) / TELAS_INICIO) * 100)}%` }} />
        </div>
      </div>
      <h2 className="font-display text-2xl">{titulo}</h2>

      {passo === 0 && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {OPCOES_CATEGORIA.map(({ k, rotulo, Icone }) => {
              const marcada = g.some((b) => b.montada?.categoria === k);
              return (
                <button
                  key={k}
                  type="button"
                  aria-pressed={marcada}
                  onClick={() => alternar(k)}
                  className={cn('flex flex-col items-center gap-2 rounded-lg border p-3 text-sm transition-colors', marcada ? 'border-foreground bg-foreground text-background' : 'border-border hover:border-foreground/60')}
                >
                  <Icone className="size-6" /> {rotulo}
                </button>
              );
            })}
          </div>
          {g.map((b) => (
            <div key={b.id} className="space-y-2">
              {cabecalho(b)}
              <OQueBuscar m={b.montada as FiltrosBusca} mudar={(p) => filtroDe(b.id, p)} semCategoria />
            </div>
          ))}
          {primeiraBusca && (
            <div className="max-w-md">
              <Rotulo texto="Excluir anúncios com">
                <Etiquetas
                  valor={primeiraBusca.regras.palavrasProibidas}
                  onChange={(v) => regraTodas({ palavrasProibidas: v })}
                  placeholder={g.every((b) => b.montada?.categoria === 'imoveis') ? 'Ex.: permuta' : g.every((b) => b.montada?.categoria === 'todas') ? 'Ex.: quebrado' : 'Ex.: leilão'}
                  max={40}
                />
              </Rotulo>
            </div>
          )}
        </div>
      )}

      {passo === 1 && primeiraBusca && <OndeBuscar m={primeiraBusca.montada as FiltrosBusca} mudar={lugar} />}

      {passo === 2 && (
        <div className="space-y-5">
          {g.map((b) => {
            const temAno = CATEGORIAS[(b.montada as FiltrosBusca).categoria].temAno;
            return (
              <div key={b.id} className="space-y-2">
                {cabecalho(b)}
                <div className="grid gap-3 sm:grid-cols-2">
                  <Rotulo texto="Preço de (R$)">
                    <Numero valor={b.regras.precoMin} onChange={(n) => regraDe(b.id, { precoMin: n })} placeholder="Qualquer" />
                  </Rotulo>
                  <Rotulo texto="Preço até (R$)">
                    <Numero valor={b.regras.precoMax} onChange={(n) => regraDe(b.id, { precoMax: n })} placeholder="Qualquer" />
                  </Rotulo>
                  {temAno && (
                    <>
                      <FaixaLivre titulo="Ano" qualquer="Qualquer ano" vazio={b.regras.anoMin == null && b.regras.anoMax == null} limpar={() => regraDe(b.id, { anoMin: null, anoMax: null })}>
                        <div className="grid grid-cols-2 gap-2">
                          <Numero valor={b.regras.anoMin} onChange={(n) => regraDe(b.id, { anoMin: n })} placeholder="de (2018)" aria-label="Ano de" />
                          <Numero valor={b.regras.anoMax} onChange={(n) => regraDe(b.id, { anoMax: n })} placeholder="até (2024)" aria-label="Ano até" />
                        </div>
                      </FaixaLivre>
                      <FaixaLivre titulo="Km até" qualquer="Qualquer km" vazio={b.regras.kmMax == null} limpar={() => regraDe(b.id, { kmMax: null })}>
                        <Numero valor={b.regras.kmMax} onChange={(n) => regraDe(b.id, { kmMax: n })} placeholder="100000" aria-label="Km até" />
                      </FaixaLivre>
                    </>
                  )}
                </div>
              </div>
            );
          })}
          {primeiraBusca && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={primeiraBusca.regras.apenasParticular} onChange={(e) => regraTodas({ apenasParticular: e.target.checked })} /> Só vendedor particular
            </label>
          )}
        </div>
      )}

      {passo === 3 && (
        <Variacoes valor={c.mensagensPadrao.length > 0 ? c.mensagensPadrao : ['']} minimo={1} exemplo={exemplo} onChange={(v) => mexer((x) => ({ ...x, mensagensPadrao: v }))} />
      )}

      {passo === 4 && (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-2">
            {RITMOS.map((x) => (
              <button
                key={x.dia}
                type="button"
                onClick={() => ritmo({ maxPorDia: x.dia, maxPorHora: x.hora })}
                className={cn('rounded-lg border p-3 text-center transition-colors', r.maxPorDia === x.dia ? 'border-foreground bg-foreground text-background' : 'border-border hover:border-foreground/60')}
              >
                <div className="text-2xl font-medium">{x.dia}</div>
                <div className="text-sm">{x.rotulo}</div>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {DIAS.map((d, k) => (
              <button
                key={d}
                type="button"
                aria-pressed={r.diasSemana.includes(k)}
                onClick={() => ritmo({ diasSemana: r.diasSemana.includes(k) ? r.diasSemana.filter((x) => x !== k) : [...r.diasSemana, k].sort() })}
                className={cn('rounded-full border px-3 py-1 text-sm', r.diasSemana.includes(k) ? 'border-foreground bg-foreground text-background' : 'border-border text-muted-foreground')}
              >
                {d}
              </button>
            ))}
          </div>
          <div className="grid max-w-xs grid-cols-2 gap-3">
            <Rotulo texto="Começa às">
              <select className={campo} value={r.horaInicio} onChange={(e) => ritmo({ horaInicio: Number(e.target.value) })}>
                {horas(HORA_HUMANA_INICIO, Math.min(HORA_HUMANA_FIM - 1, r.horaFim - 1)).map((h) => <option key={h} value={h}>{h}h</option>)}
              </select>
            </Rotulo>
            <Rotulo texto="Para às">
              <select className={campo} value={r.horaFim} onChange={(e) => ritmo({ horaFim: Number(e.target.value) })}>
                {horas(Math.max(HORA_HUMANA_INICIO + 1, r.horaInicio + 1), HORA_HUMANA_FIM).map((h) => <option key={h} value={h}>{h}h</option>)}
              </select>
            </Rotulo>
          </div>
        </div>
      )}

      {passo === 5 && (
        <div className="space-y-4 text-sm">
          {LOJA_EXTENSAO ? (
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                <a href={LOJA_EXTENSAO} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-md bg-foreground px-3 py-1.5 font-medium text-background">
                  <Download className="size-4" /> Instalar pela Chrome Web Store
                </a>
              </li>
              <li>Recarregue esta página.</li>
              <li>Entre na sua conta da OLX neste Chrome.</li>
            </ol>
          ) : (
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                <a href={ARQUIVO_EXTENSAO} download className="inline-flex items-center gap-2 rounded-md bg-foreground px-3 py-1.5 font-medium text-background">
                  <Download className="size-4" /> Baixar a extensão ({VERSAO_ATUAL_EXTENSAO})
                </a>
              </li>
              <li>Abra o arquivo baixado e guarde a pasta <strong>prospeccao-olx</strong> em Documentos.</li>
              <li>
                No Chrome, abra <code className="rounded bg-muted px-1">chrome://extensions</code> e ligue o <strong>Modo do desenvolvedor</strong>.
              </li>
              <li>
                <strong>Carregar sem compactação</strong> → pasta <strong>prospeccao-olx</strong>.
              </li>
              <li>Recarregue esta página.</li>
              <li>Entre na sua conta da OLX neste Chrome.</li>
            </ol>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <a href="https://www.olx.com.br" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-muted-foreground underline hover:text-foreground">
              Abrir a OLX <ExternalLink className="size-3" />
            </a>
          </div>
          <div className={cn('flex items-center gap-2 rounded-md border p-3', conectada ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : 'border-border text-muted-foreground')}>
            {conectada ? <CircleCheck className="size-4" /> : <Loader2 className="size-4 animate-spin" />}
            {conectada ? 'Extensão conectada' : 'Esperando a extensão…'}
          </div>
        </div>
      )}

      {passo === 6 && (
        <div className="space-y-4">
          <ul className="space-y-2 text-sm">
            {g.map((b) => (
              <li key={b.id} className="flex gap-2">
                <Search className="mt-0.5 size-4 shrink-0 text-muted-foreground" /> {descreverBusca(b.montada as FiltrosBusca, b.regras)}
              </li>
            ))}
            {primeiraBusca && primeiraBusca.regras.palavrasProibidas.length > 0 && (
              <li className="flex gap-2">
                <Ban className="mt-0.5 size-4 shrink-0 text-muted-foreground" /> Exclui: {primeiraBusca.regras.palavrasProibidas.join(', ')}
              </li>
            )}
            <li className="flex gap-2 text-justify hyphens-auto">
              <MessageCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground" /> {renderizar(primeira, exemplo)}
            </li>
            <li className="flex gap-2">
              <Clock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              {r.maxPorDia} por dia · {r.diasSemana.map((d) => DIAS[d]).join(', ')} · {r.horaInicio}h às {r.horaFim}h
            </li>
            {!c.modoSimulado && (
              <li className="flex gap-2 text-amber-300">
                <CircleCheck className="mt-0.5 size-4 shrink-0" /> Envio de verdade{c.pausado ? ' (pausado: retome no painel)' : ''}
              </li>
            )}
            <li className={cn('flex gap-2', conectada ? 'text-emerald-300' : 'text-amber-300')}>
              <CircleCheck className="mt-0.5 size-4 shrink-0" /> {conectada ? 'Extensão conectada' : 'Extensão sem sinal agora'}
            </li>
          </ul>
          <Button size="lg" onClick={terminar} disabled={ocupado}>
            {ocupado ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />} {c.modoSimulado ? 'Fazer a primeira busca (ensaio)' : 'Concluir'}
          </Button>
        </div>
      )}

      {erro && !(passo === 5 && conectada) && <p className="text-sm text-red-300">{erro}</p>}

      <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
        <Button
          variant="ghost"
          className={cn(passo === 0 && 'invisible')}
          onClick={() => {
            setErro(null);
            setPasso(passo - 1);
          }}
        >
          <ArrowLeft className="size-4" /> Voltar
        </Button>
        {passo < TELAS_INICIO - 1 && (
          <Button onClick={proximo} disabled={ocupado}>
            {ocupado ? <Loader2 className="size-4 animate-spin" /> : null} Próximo <ArrowRight className="size-4" />
          </Button>
        )}
      </div>
    </section>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, Ban, Bike, Car, CircleCheck, Clock, Download, ExternalLink, Home, Loader2, MessageCircle, Package, Play, RefreshCw, Search, Send, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { campo, Etiquetas, exemploDaCategoria, FaixaLivre, linkConversa, Numero, OndeBuscar, OQueBuscar, Rotulo, Variacoes } from '@/components/olx/campos';
import { InstalarExtensao } from '@/components/olx/InstalarExtensao';
import { CATEGORIAS, descreverBusca, filtrosVazios, nomeAutomatico } from '@/lib/olx/busca-url';
import { RITMOS_PRONTOS } from '@/lib/olx/config';
import { LOJA_EXTENSAO } from '@/lib/olx/extensao';
import { previaDoLead, renderizar, variaveisDesconhecidas } from '@/lib/olx/mensagem';
import {
  HORA_MAX,
  HORA_MIN,
  REGRAS_VAZIAS,
  TELAS_CONFIGURACAO,
  TELAS_INICIO,
  type Busca,
  type CategoriaOlx,
  type Config,
  type EstadoRobo,
  type FiltrosBusca,
  type Lead,
  type Regras,
} from '@/lib/olx/tipos';

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const horas = (de: number, ate: number) => Array.from({ length: ate - de + 1 }, (_, i) => de + i);
/** Nome curto de cada tela, para a barra de progresso. */
const NOMES_TELAS = ['O quê', 'Onde', 'Preço', 'Mensagem', 'Ritmo', 'Extensão', 'Resumo', 'Busca', 'Ensaio', 'Envio'];
/** "14:05" no relógio de Brasília. */
const hora = (ms: number) => new Date(ms).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
const dinheiro = (n: number | null) => (n == null ? '' : `R$ ${n.toLocaleString('pt-BR')}`);
/** O pedido de busca libera só as buscas lidas há 2 min ou mais (tarefa.ts): a leitura desse tempo para cá já vale. */
const JANELA_BUSCA_MS = 2 * 60_000;

/** O que o painel lê do robô a cada atualização, para as telas da busca, do ensaio e do envio. */
export interface AoVivo {
  estado: EstadoRobo;
  /** A lista chega cortada nos prontos e ignorados mais recentes. */
  leads: Lead[];
  /** Total de anúncios prontos para enviar. */
  prontos: number;
  /** null = o robô pode trabalhar agora; senão, por que está descansando. */
  expediente: string | null;
  agora: number;
  enviadosHoje: number;
}

const OPCOES_CATEGORIA: { k: CategoriaOlx; rotulo: string; Icone: typeof Car }[] = [
  { k: 'carros', rotulo: 'Carros', Icone: Car },
  { k: 'motos', rotulo: 'Motos', Icone: Bike },
  { k: 'caminhoes', rotulo: 'Caminhões', Icone: Truck },
  { k: 'imoveis', rotulo: 'Imóveis', Icone: Home },
  { k: 'todas', rotulo: 'Outro produto', Icone: Package },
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
 * Passo a passo: uma pergunta por tela, com Voltar e Próximo. Cada Próximo grava a configuração e a tela em que a
 * pessoa está (fechou a aba, volta ali). As 7 primeiras montam a busca e o robô só trabalha depois delas; as 3 últimas
 * acompanham a primeira busca, o ensaio e o primeiro envio de verdade. Depois de feito, dá para abrir de novo pelo
 * painel e pular para qualquer tela pela barra de progresso.
 * Cada categoria marcada é uma busca; lugar, palavras excluídas e "só particular" valem para todas.
 */
export function ConfiguracaoGuiada({
  inicial,
  comecarEm,
  email,
  conectada,
  antiga,
  antigaLigada,
  aoVivo,
  recarregar,
  salvar,
  buscarAgora,
  sair,
}: {
  inicial: Config;
  /** A tela que abre: onde a pessoa parou, ou a primeira quando ela pede o passo a passo no painel. */
  comecarEm: number;
  email: string;
  /** A extensão entrou nesta conta, deu sinal há pouco e é de uma versão que trabalha. */
  conectada: boolean;
  /** A última versão que a conta viu, quando é anterior à atual (a instalação começa removendo ela). */
  antiga: string | null;
  /** Essa versão antiga ainda está dando sinal, sem receber tarefa. */
  antigaLigada: boolean;
  aoVivo: AoVivo;
  recarregar: () => void;
  salvar: (c: Config) => Promise<boolean>;
  /** Pede ao robô as buscas já; devolve o recado para mostrar. */
  buscarAgora: () => Promise<string>;
  /** Volta ao painel (o fim do passo a passo já foi gravado). */
  sair: () => void;
}) {
  const [c, setC] = useState(() => comBusca(inicial));
  // Busca que já existia é desligada ao desmarcar a categoria (guarda o histórico); a criada aqui é apagada.
  const [existentes] = useState(() => new Set(inicial.buscas.map((b) => b.id)));
  const [passo, setPasso] = useState(() => {
    const p = Math.min(Math.max(comecarEm, 0), TELAS_INICIO - 1);
    return inicial.inicio.concluidoEm == null ? Math.min(p, TELAS_CONFIGURACAO - 1) : p;
  });
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  /** Quando a busca foi pedida nesta tela (null = abriu direto na tela da busca: mostra a última leitura). */
  const [pedidaEm, setPedidaEm] = useState<number | null>(null);
  const [recado, setRecado] = useState<string | null>(null);
  /** Quando o envio de verdade foi ligado nesta tela. */
  const [ligadoEm, setLigadoEm] = useState<number | null>(null);

  const g = geridas(c);
  const primeiraBusca = g[0];
  const r = c.ritmo;
  const algumTemAno = g.some((b) => CATEGORIAS[(b.montada as FiltrosBusca).categoria].temAno);
  const rotuloDe = (b: Busca) => OPCOES_CATEGORIA.find((o) => o.k === b.montada?.categoria)?.rotulo ?? '';

  const configurada = c.inicio.concluidoEm != null;

  // Tela nova começa do alto (a anterior pode ter ficado rolada até o fim).
  const abriu = useRef(false);
  useEffect(() => {
    if (abriu.current) window.scrollTo({ top: 0, behavior: 'smooth' });
    abriu.current = true;
  }, [passo]);

  // A cada 5 s: na tela da extensão, até ela entrar; nas da busca e do envio, enquanto estão abertas.
  useEffect(() => {
    if (!((passo === 5 && !conectada) || passo === 7 || passo === 9)) return;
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

  function problema(passo: number): string | null {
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
    if (passo === 4 && !RITMOS_PRONTOS.some((x) => x.maxPorDia === r.maxPorDia)) return 'Escolha quantas mensagens por dia.';
    if (passo === 4 && r.diasSemana.length === 0) return 'Marque pelo menos um dia.';
    if (passo === 5 && !conectada) return antigaLigada ? `Remova a versão antiga (${antiga}) e instale a nova.` : 'A extensão ainda não entrou nesta conta.';
    return null;
  }

  /** Grava o que está na tela junto com a tela de destino e vai para ela. */
  async function gravarEIr(destino: number, mudar: (x: Config) => Config = (x) => x): Promise<boolean> {
    setOcupado(true);
    const n = mudar({ ...c, mensagensPadrao: c.mensagensPadrao.filter((t) => t.trim()), inicio: { ...c.inicio, passo: destino } });
    const ok = await salvar(n);
    setOcupado(false);
    if (!ok) {
      setErro('Não consegui salvar. Tente de novo.');
      return false;
    }
    setC(n);
    setErro(null);
    setPasso(destino);
    return true;
  }

  async function proximo() {
    const p = problema(passo);
    if (p) return setErro(p);
    await gravarEIr(passo + 1);
  }

  /** Pela barra de progresso (só com a configuração já feita). Para a frente, confere antes as telas da busca. */
  async function ir(destino: number) {
    if (destino === passo || ocupado) return;
    if (destino < passo) {
      setErro(null);
      return setPasso(destino);
    }
    for (let p = 0; p < Math.min(destino, 5); p++) {
      const x = problema(p);
      if (x) {
        setPasso(p);
        return setErro(x);
      }
    }
    await gravarEIr(destino);
  }

  // Os instantes daqui são do relógio do servidor (aoVivo.agora), o mesmo das leituras e dos envios.
  async function pedirBusca() {
    setPedidaEm(aoVivo.agora);
    setRecado(null);
    setRecado(await buscarAgora());
  }

  /** Tela 7: libera o robô e pede a busca já. */
  async function buscar() {
    // Conta nova chega aqui em ensaio (o padrão) e sai buscando. Quem já enviava de verdade antes continua como
    // estava: se tinha pausado, segue pausado até retomar (não volta a enviar sozinho).
    const ok = await gravarEIr(7, (x) => ({ ...x, pausado: x.modoSimulado ? false : x.pausado, inicio: { ...x.inicio, concluidoEm: Date.now() } }));
    if (ok) await pedirBusca();
  }

  async function mudarEnvio(enviar: boolean) {
    if (enviar) {
      const para = aoVivo.prontos === 0 ? 'para os anúncios novos que passarem nas suas regras' : `para ${aoVivo.prontos === 1 ? 'o anúncio pronto' : `os ${aoVivo.prontos} anúncios prontos`} e para os novos`;
      if (!window.confirm(`A extensão vai mandar a mensagem pela conta da OLX logada no seu Chrome ${para}, um por um, até ${r.maxPorDia} por dia. Ligar o envio?`)) return;
    }
    if (await gravarEIr(passo, (x) => ({ ...x, modoSimulado: !enviar, pausado: false }))) setLigadoEm(enviar ? aoVivo.agora : null);
  }

  async function retomar() {
    await gravarEIr(passo, (x) => ({ ...x, pausado: false }));
  }

  /** Última tela: marca o passo a passo como feito e volta ao painel. */
  async function finalizar() {
    if (await gravarEIr(TELAS_INICIO - 1, (x) => ({ ...x, inicio: { ...x.inicio, acompanhadoEm: Date.now() } }))) sair();
  }

  const titulo = [
    'O que você quer prospectar na OLX?',
    'Onde?',
    algumTemAno ? 'Preço, ano e km' : 'Faixa de preço',
    'Sua mensagem',
    'Quantas mensagens por dia?',
    'Ligar o robô no seu Chrome',
    'Tudo pronto',
    'Buscando na OLX',
    'Ensaio: quem vai receber a mensagem',
    'Mandar a mensagem de verdade',
  ][passo];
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
          Tela {passo + 1} de {TELAS_INICIO} · {NOMES_TELAS[passo]}
        </div>
        <div className="flex gap-1">
          {NOMES_TELAS.map((nome, i) => {
            const cor = cn('h-1.5 w-full rounded-full transition-colors', i <= passo ? 'bg-foreground' : 'bg-foreground/20');
            return configurada ? (
              <button key={nome} type="button" title={nome} aria-label={`Ir para a tela ${i + 1}: ${nome}`} onClick={() => ir(i)} disabled={ocupado} className="flex-1 py-1">
                <span className={cn(cor, 'block hover:opacity-70')} />
              </button>
            ) : (
              <span key={nome} className="flex-1 py-1">
                <span className={cn(cor, 'block')} />
              </span>
            );
          })}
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
            {RITMOS_PRONTOS.map(({ rotulo, ...x }) => (
              <button
                key={x.maxPorDia}
                type="button"
                onClick={() => ritmo(x)}
                className={cn('rounded-lg border p-3 text-center transition-colors', r.maxPorDia === x.maxPorDia ? 'border-foreground bg-foreground text-background' : 'border-border hover:border-foreground/60')}
              >
                <div className="text-2xl font-medium">{x.maxPorDia}</div>
                <div className="text-sm">{rotulo}</div>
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
                {horas(HORA_MIN, Math.min(HORA_MAX - 1, r.horaFim - 1)).map((h) => <option key={h} value={h}>{h}h</option>)}
              </select>
            </Rotulo>
            <Rotulo texto="Para às">
              <select className={campo} value={r.horaFim} onChange={(e) => ritmo({ horaFim: Number(e.target.value) })}>
                {horas(Math.max(HORA_MIN + 1, r.horaInicio + 1), HORA_MAX).map((h) => <option key={h} value={h}>{h}h</option>)}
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
              <li>
                Entre na sua conta da OLX neste Chrome.{' '}
                <a href="https://www.olx.com.br" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-muted-foreground underline hover:text-foreground">
                  Abrir a OLX <ExternalLink className="size-3" />
                </a>
              </li>
            </ol>
          ) : (
            <InstalarExtensao email={email} antiga={antiga} />
          )}
          <div
            className={cn(
              'flex items-center gap-2 rounded-md border p-3',
              conectada ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : antigaLigada ? 'border-amber-500/40 bg-amber-500/10 text-amber-300' : 'border-border text-muted-foreground',
            )}
          >
            {conectada ? <CircleCheck className="size-4" /> : antigaLigada ? <AlertTriangle className="size-4" /> : <Loader2 className="size-4 animate-spin" />}
            {conectada ? 'Extensão conectada' : antigaLigada ? `A versão antiga (${antiga}) ainda está ligada` : 'Esperando a extensão…'}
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
          <Button size="lg" onClick={buscar} disabled={ocupado}>
            {ocupado ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />} Fazer a busca
          </Button>
        </div>
      )}

      {passo >= 7 && <Bloqueios c={c} aoVivo={aoVivo} conectada={conectada} retomar={retomar} ocupado={ocupado} />}

      {passo === 7 && <TelaBusca c={c} aoVivo={aoVivo} pedidaEm={pedidaEm} recado={recado} pedirBusca={pedirBusca} />}

      {passo === 8 && (
        <TelaEnsaio
          c={c}
          aoVivo={aoVivo}
          buscarDeNovo={async () => {
            setPasso(7);
            await pedirBusca();
          }}
        />
      )}

      {passo === 9 && <TelaEnvio c={c} aoVivo={aoVivo} ligadoEm={ligadoEm} ocupado={ocupado} mudarEnvio={mudarEnvio} finalizar={finalizar} />}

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
        {passo !== TELAS_CONFIGURACAO - 1 && passo < TELAS_INICIO - 1 && (
          <Button onClick={proximo} disabled={ocupado}>
            {ocupado ? <Loader2 className="size-4 animate-spin" /> : null} Próximo <ArrowRight className="size-4" />
          </Button>
        )}
      </div>
    </section>
  );
}

/** O que impede o robô de buscar ou enviar agora, nas telas da busca, do ensaio e do envio. */
function Bloqueios({ c, aoVivo, conectada, retomar, ocupado }: { c: Config; aoVivo: AoVivo; conectada: boolean; retomar: () => void; ocupado: boolean }) {
  const { estado, agora, expediente } = aoVivo;
  const itens: { k: string; t: React.ReactNode }[] = [];
  if (!conectada) itens.push({ k: 'extensao', t: 'Extensão sem sinal: abra o Chrome em que ela está instalada.' });
  if (c.pausado) {
    itens.push({
      k: 'pausado',
      t: (
        <span className="flex flex-wrap items-center gap-2">
          Robô pausado.
          <Button size="sm" variant="outline" onClick={retomar} disabled={ocupado}>
            <Play className="size-4" /> Retomar
          </Button>
        </span>
      ),
    });
  }
  if (estado.pausadoAte > agora) itens.push({ k: 'verificacao', t: `Pausa automática até ${hora(estado.pausadoAte)}: a OLX pediu verificação. Confira a OLX no Chrome.` });
  if (estado.sessao === 'expirada') itens.push({ k: 'sessao', t: 'A OLX está deslogada neste Chrome: entre na sua conta.' });
  if (expediente) itens.push({ k: 'expediente', t: `Robô descansando: ${expediente}.` });
  if (itens.length === 0) return null;
  return (
    <ul className="space-y-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-100">
      {itens.map((x) => (
        <li key={x.k} className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-300" /> {x.t}
        </li>
      ))}
    </ul>
  );
}

function Numerao({ n, rotulo, cor }: { n: number; rotulo: string; cor?: string }) {
  return (
    <div className="rounded-md bg-muted/40 p-2">
      <div className={cn('text-2xl font-semibold tabular-nums', cor)}>{n}</div>
      <div className="text-xs text-muted-foreground">{rotulo}</div>
    </div>
  );
}

function Situacao({ l }: { l: Lead }) {
  if (l.status === 'fila') return <span className="shrink-0 rounded bg-sky-500/15 px-1.5 py-0.5 text-xs text-sky-300">Pronto</span>;
  if (l.status === 'ignorado') {
    return (
      <span className="max-w-[45%] shrink-0 text-right text-xs text-muted-foreground">
        <span className="rounded bg-zinc-500/15 px-1.5 py-0.5">Barrado</span>
        {l.motivo && <span className="mt-0.5 block">{l.motivo}</span>}
      </span>
    );
  }
  const rotulo = l.status === 'enviado' ? (l.real ? 'Enviado' : 'Pronto') : l.status === 'respondeu' ? 'Respondeu' : l.status === 'erro' ? 'Erro' : 'Descartado';
  return <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-xs">{rotulo}</span>;
}

/** Tela 8: a busca acontecendo, busca a busca, e os anúncios que ela vai achando. */
function TelaBusca({ c, aoVivo, pedidaEm, recado, pedirBusca }: { c: Config; aoVivo: AoVivo; pedidaEm: number | null; recado: string | null; pedirBusca: () => Promise<void> }) {
  const { estado, leads, agora } = aoVivo;
  const [pedindo, setPedindo] = useState(false);
  const ativas = c.buscas.filter((b) => b.ativa);
  const desde = pedidaEm == null ? 0 : pedidaEm - JANELA_BUSCA_MS;
  const achados = leads.filter((l) => l.encontradoEm >= desde).sort((a, b) => b.encontradoEm - a.encontradoEm);

  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        {ativas.map((b) => {
          const lida = estado.leituras?.[b.id];
          const l = lida != null && lida.em >= desde ? lida : null;
          const lendo = l != null && agora - l.em < 90_000;
          return (
            <li key={b.id} className="space-y-2 rounded-lg border border-border p-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                {l == null || lendo ? <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" /> : <CircleCheck className="size-4 shrink-0 text-emerald-300" />}
                <span className="min-w-0 flex-1 truncate">{b.nome}</span>
                {l != null && <span className="text-xs font-normal text-muted-foreground">{lendo ? 'lendo…' : hora(l.em)}</span>}
              </div>
              {l == null ? (
                <div className="text-sm text-muted-foreground">Esperando o robô abrir a OLX…</div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <Numerao n={l.lidos} rotulo="lidos" />
                    <Numerao n={l.novos} rotulo="novos" />
                    <Numerao n={l.prontos} rotulo="prontos" cor="text-sky-300" />
                    <Numerao n={l.novos - l.prontos} rotulo="barrados" />
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {l.porPagina.length} {l.porPagina.length === 1 ? 'página' : 'páginas'}
                    {l.jaConhecidos > 0 && ` · ${l.jaConhecidos} já vistos antes`}
                    {l.foraDoLugar > 0 && ` · ${l.foraDoLugar} de outro lugar`}
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>

      {achados.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Últimos achados</h3>
          <ul className="divide-y divide-border rounded-lg border border-border text-sm">
            {achados.slice(0, 8).map((l) => (
              <li key={l.id} className="flex items-start gap-3 p-2">
                <a href={l.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 hover:underline">
                  <div className="truncate">{l.titulo}</div>
                  <div className="text-xs text-muted-foreground">{[dinheiro(l.preco), l.cidade].filter(Boolean).join(' · ')}</div>
                </a>
                <Situacao l={l} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          disabled={pedindo}
          onClick={async () => {
            setPedindo(true);
            await pedirBusca();
            setPedindo(false);
          }}
        >
          <RefreshCw className={cn('size-4', pedindo && 'animate-spin')} /> Buscar de novo
        </Button>
        {recado && <span className="text-sm text-muted-foreground">{recado}</span>}
      </div>
    </div>
  );
}

/** Tela 9: os anúncios prontos e a mensagem que cada um vai receber, sem mandar nada. */
function TelaEnsaio({ c, aoVivo, buscarDeNovo }: { c: Config; aoVivo: AoVivo; buscarDeNovo: () => void }) {
  const { leads, prontos, agora } = aoVivo;
  const fila = leads.filter((l) => l.status === 'fila').sort((a, b) => b.encontradoEm - a.encontradoEm);
  const motivos = new Map<string, number>();
  for (const l of leads) if (l.status === 'ignorado' && l.motivo) motivos.set(l.motivo, (motivos.get(l.motivo) ?? 0) + 1);
  const barrados = [...motivos].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const mostrados = fila.slice(0, 10);

  return (
    <div className="space-y-4">
      <div className="flex items-baseline gap-3">
        <span className="text-4xl font-semibold tabular-nums text-sky-300">{prontos}</span>
        <span className="text-sm">{prontos === 1 ? 'anúncio pronto' : 'anúncios prontos'} para receber a mensagem</span>
      </div>
      {mostrados.length === 0 ? (
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          Nenhum anúncio pronto ainda.
          <Button variant="outline" size="sm" onClick={buscarDeNovo}>
            <RefreshCw className="size-4" /> Buscar de novo
          </Button>
        </div>
      ) : (
        <ul className="space-y-2">
          {mostrados.map((l) => {
            const p = previaDoLead(l, c, agora);
            return (
              <li key={l.id} className="space-y-1.5 rounded-lg border border-border p-3 text-sm">
                <a href={l.url} target="_blank" rel="noreferrer" className="inline-flex items-start gap-1 font-medium hover:underline">
                  {l.titulo} <ExternalLink className="mt-1 size-3 shrink-0 opacity-60" />
                </a>
                <div className="text-xs text-muted-foreground">{[dinheiro(l.preco), l.cidade].filter(Boolean).join(' · ')}</div>
                {p ? (
                  <div className="flex gap-2 rounded-md bg-sky-500/10 p-2 text-sky-100">
                    <MessageCircle className="mt-0.5 size-4 shrink-0" /> <span className="text-justify hyphens-auto">{p}</span>
                  </div>
                ) : (
                  <div className="text-amber-300">Sem mensagem configurada</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {prontos > mostrados.length && mostrados.length > 0 && (
        <div className="text-xs text-muted-foreground">+ {prontos - mostrados.length} em Prontos para enviar, no painel</div>
      )}
      {barrados.length > 0 && (
        <div className="space-y-1.5">
          <h3 className="text-sm font-medium">Barrados pelas suas regras</h3>
          <div className="flex flex-wrap gap-1.5">
            {barrados.map(([m, n]) => (
              <span key={m} className="rounded-full bg-muted px-2.5 py-1 text-xs">
                {m} · {n}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Tela 10: ligar o envio de verdade e ver a primeira mensagem sair. */
function TelaEnvio({
  c,
  aoVivo,
  ligadoEm,
  ocupado,
  mudarEnvio,
  finalizar,
}: {
  c: Config;
  aoVivo: AoVivo;
  ligadoEm: number | null;
  ocupado: boolean;
  mudarEnvio: (enviar: boolean) => void;
  finalizar: () => void;
}) {
  const { estado, leads, prontos, agora, enviadosHoje } = aoVivo;
  const r = c.ritmo;
  const enviando = !c.modoSimulado && !c.pausado;
  const enviados = leads.filter((l) => l.real && l.enviadoEm != null && l.enviadoEm >= (ligadoEm ?? 0)).sort((a, b) => (b.enviadoEm ?? 0) - (a.enviadoEm ?? 0));
  const ultimo = enviados[0];

  if (!enviando) {
    return (
      <div className="space-y-4">
        <ul className="space-y-2 text-sm">
          <li className="flex gap-2">
            <Send className="mt-0.5 size-4 shrink-0 text-muted-foreground" /> {prontos} {prontos === 1 ? 'anúncio pronto' : 'anúncios prontos'}
          </li>
          <li className="flex gap-2">
            <Clock className="mt-0.5 size-4 shrink-0 text-muted-foreground" /> Até {r.maxPorDia} por dia · {r.diasSemana.map((d) => DIAS[d]).join(', ')} · {r.horaInicio}h às {r.horaFim}h
          </li>
          <li className={cn('flex gap-2', estado.sessao === 'ok' ? 'text-emerald-300' : 'text-amber-300')}>
            <CircleCheck className="mt-0.5 size-4 shrink-0" /> {estado.sessao === 'ok' ? 'OLX logada neste Chrome' : 'OLX ainda não conferida neste Chrome'}
          </li>
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button size="lg" variant="destructive" onClick={() => mudarEnvio(true)} disabled={ocupado}>
            {ocupado ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Ligar o envio
          </Button>
          <Button size="lg" variant="ghost" onClick={finalizar} disabled={ocupado}>
            Continuar no ensaio
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-red-500/25 px-3 py-1 font-medium text-red-300">Enviando</span>
        <span className="rounded-full bg-muted px-3 py-1">
          Hoje: {enviadosHoje}/{r.maxPorDia}
        </span>
        {estado.proximoEnvioApos > agora && <span className="rounded-full bg-muted px-3 py-1">Próximo envio a partir de {hora(estado.proximoEnvioApos)}</span>}
      </div>
      {ultimo ? (
        <div className="space-y-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm">
          <div className="flex items-center gap-2 font-medium text-emerald-300">
            <CircleCheck className="size-4" /> Mensagem enviada às {hora(ultimo.enviadoEm ?? agora)}
            {ligadoEm != null && enviados.length > 1 && <span className="font-normal text-muted-foreground">({enviados.length} desde que ligou)</span>}
          </div>
          <a href={ultimo.url} target="_blank" rel="noreferrer" className="inline-flex items-start gap-1 hover:underline">
            {ultimo.titulo} <ExternalLink className="mt-1 size-3 shrink-0 opacity-60" />
          </a>
          {ultimo.mensagem && <div className="text-justify text-muted-foreground hyphens-auto">“{ultimo.mensagem}”</div>}
          <a href={linkConversa(ultimo.id)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-md border border-emerald-500/50 px-2 py-1 text-xs text-emerald-300">
            <MessageCircle className="size-3" /> Ver a conversa
          </a>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-md border border-border p-3 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> {prontos === 0 ? 'Esperando um anúncio pronto…' : 'Esperando a primeira mensagem sair…'}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="lg" onClick={finalizar} disabled={ocupado}>
          Ir para o painel <ArrowRight className="size-4" />
        </Button>
        <Button size="lg" variant="ghost" onClick={() => mudarEnvio(false)} disabled={ocupado}>
          Voltar para o ensaio
        </Button>
      </div>
    </div>
  );
}

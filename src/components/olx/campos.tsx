'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Info, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CATEGORIAS, MAX_MARCAS, MAX_MODELOS, NEGOCIOS, TIPOS_IMOVEL, ufsInteiras, UFS } from '@/lib/olx/busca-url';
import { MARCAS_CARRO, marcaPorSlug } from '@/lib/olx/catalogo-carros';
import { marcasDaCategoria } from '@/lib/olx/catalogo-marcas';
import { renderizar, variaveisDesconhecidas } from '@/lib/olx/mensagem';
import type { CategoriaOlx, FiltrosBusca } from '@/lib/olx/tipos';
import { SEM_PRINT } from '@/components/olx/print-da-tela';

/** Campos do painel do /olx usados nas abas e na configuração guiada. */
export const numOuNull = (t: string) => (t.trim() === '' ? null : Number(t));

/** A conversa do anúncio no chat da OLX. */
export const linkConversa = (id: string) => `https://chat.olx.com.br/?list-id=${encodeURIComponent(id)}`;

export const campo = 'h-9 w-full rounded-md border border-border bg-background px-2 text-sm';
export const area = 'w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm';

/** Fecha o que estiver aberto (lista, explicação) ao tocar fora, apertar Esc ou rolar a página (`rolar`). */
export function useFecharFora(ref: React.RefObject<HTMLElement | null>, aberto: boolean, fechar: () => void, rolar = false) {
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
export function Explica({ partes }: { partes: string[] }) {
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
export function Rotulo({ texto: t, children, dica, info }: { texto: string; children: React.ReactNode; dica?: string; info?: string[] }) {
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
export function FaixaLivre({ titulo, qualquer, caixa, vazio, limpar, children }: { titulo: string; qualquer: string; caixa?: string; vazio: boolean; limpar: () => void; children: React.ReactNode }) {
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

export function Numero({ valor, onChange, ...r }: { valor: number | null; onChange: (n: number | null) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return <input {...r} type="number" className={campo} value={valor ?? ''} onChange={(e) => onChange(numOuNull(e.target.value))} />;
}

export interface Opcao {
  valor: string;
  rotulo: string;
  /** Título do grupo (o estado, na lista de municípios). */
  grupo?: string;
}

/** Lista de marcar que abre por cima: escolhe um ou vários, sem digitar. O filtro só encurta a lista. */
export function ListaMarcar({ resumo, opcoes, marcados, alternar, limpar, filtro, bloqueio }: {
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
export function Chips({ itens, tirar }: { itens: { chave: string; rotulo: string }[]; tirar: (chave: string) => void }) {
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
export function Etiquetas({ valor, onChange, placeholder, max = 20 }: { valor: string[]; onChange: (v: string[]) => void; placeholder?: string; max?: number }) {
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

export const MAX_VARIACOES = 10;

export type Exemplo = { titulo: string; cidade: string; preco: number };
/** Anúncio de mentira para a prévia da mensagem. */
export const EXEMPLO: Record<'carros' | 'motos' | 'caminhoes' | 'imoveis' | 'produto', Exemplo> = {
  carros: { titulo: 'Toyota Hilux CD SRX 4X4 2024', cidade: 'Joinville', preco: 275900 },
  motos: { titulo: 'Honda CB 500X 2023', cidade: 'Joinville', preco: 42900 },
  caminhoes: { titulo: 'Volvo FH 540 6x4 2021', cidade: 'Joinville', preco: 690000 },
  imoveis: { titulo: 'Apartamento 2 quartos com suíte no Centro', cidade: 'Joinville', preco: 450000 },
  produto: { titulo: 'Trator Massey Ferguson 4275 4x4 2015', cidade: 'Joinville', preco: 185000 },
};

/** O anúncio de exemplo da categoria (sem busca, o de carro). */
export const exemploDaCategoria = (categoria: CategoriaOlx | null | undefined): Exemplo =>
  categoria === 'todas' ? EXEMPLO.produto : categoria ? EXEMPLO[categoria] : EXEMPLO.carros;

/**
 * Variações da mensagem, uma caixa para cada; cada envio sorteia uma. Sem quebra de linha (vai numa mensagem
 * só). Embaixo, a prévia de cada variação com um anúncio de exemplo.
 */
export function Variacoes({ valor, onChange, minimo, vazio, exemplo }: { valor: string[]; onChange: (v: string[]) => void; minimo: number; vazio?: React.ReactNode; exemplo: Exemplo }) {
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

export type Municipios = Record<string, string[]>;
let municipiosCache: Promise<Municipios> | null = null;
/** Lista do IBGE (public/olx/municipios.json, 84 KB), baixada uma vez só quando alguém abre o seletor. */
export const carregarMunicipios = () => (municipiosCache ??= fetch('/olx/municipios.json').then((r) => (r.ok ? (r.json() as Promise<Municipios>) : {})));
export const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export const NOME_UF = new Map(UFS.map((u) => [u.uf, u.nome]));
export const ORDEM_UF = new Map(UFS.map((u, i) => [u.uf, i]));
export const OPCOES_UF: Opcao[] = UFS.map((u) => ({ valor: u.uf, rotulo: `${u.nome} (${u.uf.toUpperCase()})` }));
export const chaveMun = (uf: string, nome: string) => `${uf}|${nome}`;
export const OPCOES_MARCA: Opcao[] = MARCAS_CARRO.map((x) => ({ valor: x.slug, rotulo: x.nome }));
export const chaveModelo = (marca: string, modelo: string) => `${marca}/${modelo}`;

/** Estados (um ou vários) e, se quiser, municípios desses estados — tudo em listas de marcar. */
export function OndeBuscar({ m, mudar }: { m: FiltrosBusca; mudar: (p: Partial<FiltrosBusca>) => void }) {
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
export function OQueBuscar({ m, mudar, semCategoria = false }: { m: FiltrosBusca; mudar: (p: Partial<FiltrosBusca>) => void; semCategoria?: boolean }) {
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
  const outrasMarcas = marcasDaCategoria(m.categoria);
  const nomeDaMarca = (s: string) => (carros ? marcaPorSlug(s)?.nome : outrasMarcas.find((x) => x.slug === s)?.nome) ?? s;
  const resumoMarcas = m.marcas.length === 0 ? 'Todas as marcas' : m.marcas.length <= 3 ? m.marcas.map(nomeDaMarca).join(', ') : `${m.marcas.length} marcas`;
  const resumoModelos = m.modelos.length === 0 ? 'Todos os modelos' : `${m.modelos.length} ${m.modelos.length === 1 ? 'modelo marcado' : 'modelos marcados'}`;

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {!semCategoria && (
        <Rotulo texto="Categoria">
          <select className={campo} value={m.categoria} onChange={(e) => mudar({ categoria: e.target.value as CategoriaOlx, marcas: [], modelos: [] })}>
            {Object.entries(CATEGORIAS).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}
          </select>
        </Rotulo>
      )}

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

      {outrasMarcas.length > 0 && (
        <>
          <Rotulo texto="Marcas" dica={m.marcas.length >= MAX_MARCAS ? `Limite de ${MAX_MARCAS} marcas por busca.` : undefined}>
            <ListaMarcar
              resumo={resumoMarcas}
              opcoes={outrasMarcas.map((x) => ({ valor: x.slug, rotulo: x.nome }))}
              marcados={marcasMarcadas}
              alternar={trocarMarca}
              limpar={() => mudar({ marcas: [], modelos: [] })}
              filtro="Achar a marca…"
            />
          </Rotulo>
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
              : 'Em todas as categorias, escreva o produto (ex.: trator, lancha, jet ski…): sem isso a busca traz de tudo.'
            : m.categoria === 'imoveis'
              ? 'Ex.: frente mar, piscina, nome do bairro.'
              : m.categoria === 'motos'
                ? 'Ex.: CB 500, Titan, XRE.'
                : m.categoria === 'caminhoes'
                  ? 'Ex.: 6x4, cavalo, baú.'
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

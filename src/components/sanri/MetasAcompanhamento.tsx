'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Aviso, botao, PainelBotao, PainelCampo, Rotulo } from './Controles';
import { EstadoApp } from './EstadoApp';
import { Info } from './Info';
import type { LeituraMetas } from '@/lib/sanri/metas-acompanhamento-queries';
import {
  faixasTexto,
  lancamentoTexto,
  limitesPeriodo,
  metasAtingidas,
  pctTexto,
  quandoChega,
  reais,
  resultadoTexto,
  ROTULO_CANAL,
  ROTULO_LANCAMENTO,
  rotuloPeriodo,
  situacao,
  TIPOS_LANCAMENTO,
  valorTexto,
  type CanalEnvio,
  type Lancamento,
  type MetaResultado,
  type Periodo,
  type Responsavel,
  type ResultadoMetas,
  type TipoLancamento,
} from '@/lib/sanri/metas-acompanhamento';

const ROTULO_RESP: Record<Responsavel, string> = { campo: 'Equipe de campo', escritorio: 'Escritório' };

function dataBR(iso: string, ano = false): string {
  const [a, m, d] = iso.slice(0, 10).split('-');
  return ano ? `${d}/${m}/${a}` : `${d}/${m}`;
}

function horaBR(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  });
}

function periodoDaChave(c: string): Periodo {
  const [a, s] = c.split('-');
  return { ano: Number(a), semestre: s === '2' ? 2 : 1 };
}

/** Cor do resultado: verde = meta cheia, âmbar = meia faixa, vermelho = abaixo ou travada. */
function tomMeta(m: MetaResultado): string {
  const s = situacao(m);
  if (s === 'faixa') return m.faixa === 3 ? 'bg-sage-100 text-sage' : 'bg-aviso-fundo text-aviso';
  if (s === 'abaixo' || s === 'travada') return 'bg-erro-fundo text-erro';
  return 'bg-paper-2 text-ink-2';
}

// ───────────────────────── resultado ─────────────────────────

function Resumo({ r }: { r: ResultadoMetas }) {
  const temEscritorio = r.totais.escritorio.medidas > 0;
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="flex flex-col gap-1 rounded-card border border-rule bg-paper p-4 shadow-card">
        <span className="text-xs font-medium text-ink-2">{r.previa ? 'Equipe de campo' : r.final ? 'Prêmio do semestre por pessoa' : 'Prêmio parcial por pessoa'}</span>
        {r.previa ? (
          <span className="text-2xl font-bold tabular-nums text-ink">
            {metasAtingidas(r, 'campo')} de {r.totais.campo.medidas}
            <span className="ml-1 text-sm font-medium text-ink-2">metas atingidas</span>
          </span>
        ) : (
          <span className="text-2xl font-bold tabular-nums text-ink">
            {reais(r.totais.campo.premio)}
            <span className="ml-1 text-sm font-medium text-ink-2">de {reais(r.totais.campo.maximo)} possíveis</span>
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1 rounded-card border border-rule bg-paper p-4 shadow-card">
        <span className="text-xs font-medium text-ink-2">Regra de ouro</span>
        <span className={cn('text-2xl font-bold', r.regraDeOuro.ok ? 'text-sage' : 'text-erro')}>{r.regraDeOuro.ok ? 'Cumprida' : 'Não cumprida'}</span>
      </div>
      <div className="flex flex-col gap-1 rounded-card border border-rule bg-paper p-4 shadow-card">
        <span className="text-xs font-medium text-ink-2">Escritório</span>
        {temEscritorio ? (
          r.previa ? (
            <span className="text-2xl font-bold tabular-nums text-ink">
              {metasAtingidas(r, 'escritorio')} de {r.totais.escritorio.medidas}
            </span>
          ) : (
            <span className="text-2xl font-bold tabular-nums text-ink">
              {reais(r.totais.escritorio.premio)}
              <span className="ml-1 text-sm font-medium text-ink-2">de {reais(r.totais.escritorio.maximo)} possíveis</span>
            </span>
          )
        ) : (
          <span className="text-2xl font-bold text-ink-2">Sem lançamento</span>
        )}
      </div>
    </div>
  );
}

function RegraDeOuro({ r }: { r: ResultadoMetas }) {
  const g = r.regraDeOuro;
  const linha = (rotulo: string, valor: string, ok: boolean | null) => (
    <div className="flex items-baseline justify-between gap-3 border-t border-rule py-2 first:border-t-0">
      <span className="text-sm text-ink-1">{rotulo}</span>
      <span className={cn('text-sm font-semibold tabular-nums', ok == null ? 'text-ink-2' : ok ? 'text-sage' : 'text-erro')}>{valor}</span>
    </div>
  );
  return (
    <section aria-label="Regra de ouro" className="flex flex-col gap-2 rounded-card border border-rule bg-paper p-4 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-lg font-bold text-ink">Regra de ouro</h3>
        <Info>
          <p>
            Partos (com natimortos) e óbitos lançados no sistema em até 2 dias em pelo menos {g.minimo}% dos casos, e a contagem do
            rebanho igual ao sistema. Sem isso, as metas de mortalidade não valem no semestre.
          </p>
        </Info>
      </div>
      <div className="flex flex-col">
        {linha(
          'Partos em até 2 dias',
          g.partos.total ? `${pctTexto(g.partos.pct)} (${g.partos.emDia} de ${g.partos.total})` : 'nenhum parto',
          g.partos.total ? (g.partos.pct ?? 0) >= g.minimo : null,
        )}
        {linha(
          'Óbitos em até 2 dias',
          g.obitos.total ? `${pctTexto(g.obitos.pct)} (${g.obitos.emDia} de ${g.obitos.total})` : 'nenhum óbito',
          g.obitos.total ? (g.obitos.pct ?? 0) >= g.minimo : null,
        )}
        {linha(
          'Contagem do rebanho',
          g.contagem == null ? 'falta conferir' : g.contagem ? 'igual ao sistema' : 'diferente do sistema',
          g.contagem,
        )}
      </div>
    </section>
  );
}

function Baias({ r }: { r: ResultadoMetas }) {
  const b = r.baias;
  return (
    <section aria-label="Conferência das baias" className="flex flex-col gap-2 rounded-card border border-rule bg-paper p-4 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-lg font-bold text-ink">Conferência das baias</h3>
        <Info>
          <p>
            Todo mês a Késia confere se cada animal está na baia que consta no sistema. Se algum foi trocado sem lançar, a equipe de
            campo perde o prêmio daquele mês (um sexto do semestre).
          </p>
        </Info>
      </div>
      {b.meses.length === 0 ? (
        <span className="text-sm text-ink-2">Nenhuma conferência no semestre</span>
      ) : (
        <div className="flex flex-col">
          {b.meses.map((m) => (
            <div key={m.mes} className="flex items-baseline justify-between gap-3 border-t border-rule py-2 first:border-t-0">
              <span className="text-sm text-ink-1">
                {m.mes.slice(5)}/{m.mes.slice(0, 4)}
                {m.nota ? ` · ${m.nota}` : ''}
              </span>
              <span className={cn('text-sm font-semibold', m.ok ? 'text-sage' : 'text-erro')}>{m.ok ? 'todos certos' : 'perdeu o mês'}</span>
            </div>
          ))}
        </div>
      )}
      {!r.previa && b.desconto > 0 && <span className="text-sm font-semibold text-erro">Desconto no prêmio: {reais(b.desconto)}</span>}
    </section>
  );
}

function LinhaMeta({ m, previa }: { m: MetaResultado; previa: boolean }) {
  const valor = valorTexto(m);
  return (
    <li className="flex flex-col gap-1.5 border-t border-rule py-3 first:border-t-0 sm:flex-row sm:items-center sm:gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-ink">{m.nome}</span>
          <Info>
            <p>
              {m.medida} Faixas: {faixasTexto(m)}
              {previa ? '.' : ` (R$ ${m.valores.join(' / ')}).`}
              {m.regraDeOuro ? ' Depende da regra de ouro.' : ''}
            </p>
          </Info>
        </div>
        <span className="text-xs text-ink-2">
          {m.detalhe ? `${m.detalhe} · ` : ''}Faixas {faixasTexto(m)}
        </span>
      </div>
      <div className="flex items-center justify-end gap-3">
        <span className="text-base font-semibold tabular-nums text-ink">{valor ?? '—'}</span>
        <span className={cn('min-w-24 rounded-pill px-3 py-1 text-center text-xs font-semibold', tomMeta(m))}>{resultadoTexto(m, previa)}</span>
      </div>
    </li>
  );
}

function ListaMetas({ r }: { r: ResultadoMetas }) {
  return (
    <>
      {(['campo', 'escritorio'] as Responsavel[]).map((resp) => {
        const metas = r.metas.filter((m) => m.responsavel === resp);
        if (metas.length === 0) return null;
        const t = r.totais[resp];
        return (
          <section key={resp} aria-label={ROTULO_RESP[resp]} className="flex flex-col gap-1 rounded-card border border-rule bg-paper p-4 shadow-card">
            <h3 className="text-lg font-bold text-ink">{ROTULO_RESP[resp]}</h3>
            <ul className="flex flex-col">
              {metas.map((m) => (
                <LinhaMeta key={m.id} m={m} previa={r.previa} />
              ))}
            </ul>
            <div className="flex items-baseline justify-between gap-3 border-t border-rule-strong pt-3 text-sm">
              <span className="font-semibold text-ink-1">
                {r.previa ? 'Metas atingidas' : r.final ? 'Prêmio do semestre' : 'Prêmio parcial'}
                {!r.previa && (resp === 'campo' ? ' por pessoa' : ' do escritório')}
              </span>
              <span className="font-bold tabular-nums text-ink">
                {t.medidas === 0
                  ? 'sem dado ainda'
                  : r.previa
                    ? `${metasAtingidas(r, resp)} de ${t.medidas} com dado`
                    : `${reais(t.premio)} de ${reais(t.maximo)} possíveis`}
              </span>
            </div>
          </section>
        );
      })}
    </>
  );
}

// ───────────────────────── canais ─────────────────────────

function CartaoCanal({ c, grupoNome }: { c: CanalEnvio; grupoNome: string | null }) {
  const destino =
    c.canal === 'painel' ? 'Esta aba, com login' : c.canal === 'whatsapp' ? (grupoNome ?? (c.destino ? 'grupo do robô' : 'falta o grupo')) : (c.destino ?? 'falta o endereço');
  return (
    <div className="flex flex-col gap-2 rounded-card border border-rule bg-paper p-4 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-bold text-ink">{ROTULO_CANAL[c.canal]}</h3>
        <span className={cn('rounded-pill px-3 py-1 text-xs font-semibold', c.ativo ? 'bg-sage-100 text-sage' : 'bg-paper-2 text-ink-1')}>
          {c.ativo ? 'Ligado' : 'Montado, desligado'}
        </span>
      </div>
      <dl className="flex flex-col gap-1 text-sm">
        <div className="flex gap-2">
          <dt className="shrink-0 text-ink-2">Para</dt>
          <dd className="min-w-0 break-words font-medium text-ink">{destino}</dd>
        </div>
        {c.canal !== 'painel' && (
          <div className="flex gap-2">
            <dt className="shrink-0 text-ink-2">Quando</dt>
            <dd className="text-ink-1">{quandoChega(c)}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

function PreviaWhatsapp({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }
  return (
    <section aria-label="Mensagem do WhatsApp" className="flex min-w-0 flex-col gap-3 rounded-card border border-rule bg-paper p-4 shadow-card">
      <h3 className="text-base font-bold text-ink">Mensagem do WhatsApp</h3>
      <pre className="max-h-[32rem] overflow-auto whitespace-pre-wrap break-words rounded-campo bg-ink px-4 py-3 font-mono text-sm leading-relaxed text-sage-100">
        {texto}
      </pre>
      <div>
        <PainelBotao variante="contorno" onClick={copiar}>
          {copiado ? 'Copiado' : 'Copiar'}
        </PainelBotao>
      </div>
    </section>
  );
}

function PreviaEmail({ html }: { html: string }) {
  return (
    <section aria-label="E-mail" className="flex min-w-0 flex-col gap-3 rounded-card border border-rule bg-paper p-4 shadow-card">
      <h3 className="text-base font-bold text-ink">E-mail</h3>
      {/* sandbox vazio: o HTML só é exibido, não roda script nem abre link. */}
      <iframe title="Prévia do e-mail" sandbox="" srcDoc={html} className="h-[32rem] w-full rounded-campo border border-rule bg-white" />
    </section>
  );
}

// ───────────────────────── lançamentos ─────────────────────────

function FormLancamento({ dataPadrao, hoje }: { dataPadrao: string; hoje: string }) {
  const router = useRouter();
  const [tipo, setTipo] = useState<TipoLancamento>('limpeza');
  const [data, setData] = useState(dataPadrao);
  const [valor, setValor] = useState('');
  const [ate, setAte] = useState('');
  const [total, setTotal] = useState('');
  const [nota, setNota] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [recado, setRecado] = useState<{ tom: 'erro' | 'ok'; texto: string } | null>(null);

  async function lancar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setRecado(null);
    try {
      const corpo =
        tipo === 'ccs_individual'
          ? { metaId: tipo, data, numerador: ate, denominador: total, nota }
          : { metaId: tipo, data, valor: tipo === 'contagem' || tipo === 'baias' ? Number(valor) : valor, nota };
      const r = await fetch('/sanri/api/metas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      const j = (await r.json().catch(() => ({}))) as { erro?: string };
      if (!r.ok) {
        setRecado({ tom: 'erro', texto: j.erro ?? 'não foi possível lançar' });
        return;
      }
      setValor('');
      setAte('');
      setTotal('');
      setNota('');
      setRecado({ tom: 'ok', texto: 'Lançado.' });
      router.refresh();
    } catch {
      setRecado({ tom: 'erro', texto: 'sem conexão — tente de novo' });
    } finally {
      setEnviando(false);
    }
  }

  const ehNota = tipo === 'limpeza' || tipo.startsWith('kesia_');

  return (
    <form onSubmit={lancar} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Rotulo texto="O que lançar">
          <select
            value={tipo}
            onChange={(e) => {
              setTipo(e.target.value as TipoLancamento);
              setValor('');
              setRecado(null);
            }}
            className="h-11 w-full rounded-campo border border-rule-strong bg-paper px-3 text-base text-ink"
          >
            {TIPOS_LANCAMENTO.map((t) => (
              <option key={t} value={t}>
                {ROTULO_LANCAMENTO[t]}
              </option>
            ))}
          </select>
        </Rotulo>

        {ehNota && (
          <Rotulo texto="Nota (0 a 10)">
            <PainelCampo inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="8,5" required />
          </Rotulo>
        )}
        {tipo === 'cbt' && (
          <Rotulo texto="CBT (mil UFC/mL)">
            <PainelCampo inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="18" required />
          </Rotulo>
        )}
        {tipo === 'ccs_individual' && (
          <div className="grid grid-cols-2 gap-3">
            <Rotulo texto="Até 1 milhão">
              <PainelCampo inputMode="numeric" value={ate} onChange={(e) => setAte(e.target.value)} placeholder="120" required />
            </Rotulo>
            <Rotulo texto="Analisadas">
              <PainelCampo inputMode="numeric" value={total} onChange={(e) => setTotal(e.target.value)} placeholder="190" required />
            </Rotulo>
          </div>
        )}
        {(tipo === 'contagem' || tipo === 'baias') && (
          <fieldset className="flex flex-col gap-1.5 text-sm">
            <legend className="mb-1.5 font-medium text-ink-1">{tipo === 'baias' ? 'Animais nas baias certas?' : 'Bateu com o sistema?'}</legend>
            <div className="flex gap-2">
              {[
                ['1', tipo === 'baias' ? 'Todos certos' : 'Igual'],
                ['0', tipo === 'baias' ? 'Teve erro' : 'Diferente'],
              ].map(([v, r]) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={valor === v}
                  onClick={() => setValor(v)}
                  className={cn(botao.contorno, 'flex-1', valor === v && 'border-sage bg-sage-100 text-sage hover:bg-sage-100')}
                >
                  {r}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <Rotulo texto="Observação">
          <PainelCampo value={nota} onChange={(e) => setNota(e.target.value)} maxLength={300} />
        </Rotulo>
        {/* Data por último (padrão dos formulários do Sistema Seabra). */}
        <Rotulo texto="Data">
          <PainelCampo type="date" value={data} max={hoje} onChange={(e) => setData(e.target.value)} required />
        </Rotulo>
      </div>
      {recado && <Aviso tom={recado.tom}>{recado.texto}</Aviso>}
      <div>
        <PainelBotao type="submit" disabled={enviando || ((tipo === 'contagem' || tipo === 'baias') && valor === '')}>
          {enviando ? 'Lançando…' : 'Lançar'}
        </PainelBotao>
      </div>
    </form>
  );
}

function ListaLancamentos({ lancamentos }: { lancamentos: Lancamento[] }) {
  const router = useRouter();
  const [excluindo, setExcluindo] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function excluir(l: Lancamento) {
    if (!window.confirm(`Excluir o lançamento de ${dataBR(l.dataReferencia, true)} (${ROTULO_LANCAMENTO[l.metaId]})?`)) return;
    setExcluindo(l.id);
    setErro(null);
    try {
      const r = await fetch('/sanri/api/metas', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: l.id }) });
      if (!r.ok) {
        const j = (await r.json().catch(() => ({}))) as { erro?: string };
        setErro(j.erro ?? 'não foi possível excluir');
        return;
      }
      router.refresh();
    } catch {
      setErro('sem conexão — tente de novo');
    } finally {
      setExcluindo(null);
    }
  }

  if (lancamentos.length === 0) return <p className="text-sm text-ink-2">Nenhum lançamento neste semestre.</p>;
  return (
    <div className="flex flex-col gap-2">
      {erro && <Aviso tom="erro">{erro}</Aviso>}
      <ul className="flex flex-col">
        {lancamentos.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-rule py-2 text-sm first:border-t-0">
            <span className="w-12 shrink-0 tabular-nums text-ink-2">{dataBR(l.dataReferencia)}</span>
            <span className="min-w-0 flex-1 text-ink">
              {ROTULO_LANCAMENTO[l.metaId]}
              {l.nota && <span className="block text-xs text-ink-2">{l.nota}</span>}
            </span>
            <span className="font-semibold tabular-nums text-ink">{lancamentoTexto(l)}</span>
            <PainelBotao variante="perigo" onClick={() => excluir(l)} disabled={excluindo === l.id}>
              {excluindo === l.id ? 'Excluindo…' : 'Excluir'}
            </PainelBotao>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ───────────────────────── página ─────────────────────────

export function MetasAcompanhamento({
  configurado,
  ok,
  carregadoEm,
  resultado: r,
  texto,
  html,
  canais,
  grupoNome,
  lancamentos,
  envios,
  periodo,
  atual,
  opcoes,
  hoje,
}: LeituraMetas & { periodo: string; atual: string; opcoes: string[]; hoje: string }) {
  const router = useRouter();
  const p = periodoDaChave(periodo);
  const fim = limitesPeriodo(p).fim;
  const dataPadrao = fim < hoje ? fim : hoje;

  function irPara(chave: string) {
    router.push(chave === atual ? '/sanri/metas/acompanhamento' : `/sanri/metas/acompanhamento?semestre=${chave}`);
  }

  return (
    <div lang="pt-BR" className="flex min-w-0 flex-col gap-5 [&_li_p]:text-justify [&_p]:text-justify [&_p]:hyphens-auto">
      <EstadoApp configurado={configurado} ok={ok} carregadoEm={carregadoEm} />

      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold text-ink">Acompanhamento do semestre</h2>
        <Info>
          <p>
            O sistema calcula sozinho cada meta com os dados lançados no app: mortalidade, ganho de peso, recria, matrizes, prenhez e
            leite. Cada meta paga R$ 25, R$ 50 ou R$ 75 conforme a faixa atingida (50%, 75% ou 100% da meta). Vistoria de limpeza,
            notas do escritório, CBT, CCS individual, contagem do rebanho e conferência das baias são lançadas aqui embaixo. O semestre fecha em junho e em
            dezembro; até lá, o resultado é parcial.
          </p>
        </Info>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          <span className="font-medium text-ink-1">Semestre</span>
          <select
            value={periodo}
            onChange={(e) => irPara(e.target.value)}
            className="h-11 rounded-campo border border-rule-strong bg-paper px-3 text-base text-ink"
          >
            {opcoes.map((o) => (
              <option key={o} value={o}>
                {rotuloPeriodo(periodoDaChave(o))}
              </option>
            ))}
          </select>
        </label>
        {r && (
          <span className="text-sm text-ink-2">
            {r.final ? `Resultado fechado (${dataBR(r.inicio)} a ${dataBR(r.fim, true)})` : `Parcial até ${dataBR(r.ate, true)}`}
          </span>
        )}
      </div>

      {r?.previa && (
        <Aviso tom="aviso">
          Prévia com as metas de {r.cadastroAno}. Em {r.ano} o prêmio é um valor fixo, então aqui aparece só a faixa atingida.
        </Aviso>
      )}

      {ok && !r && <Aviso tom="erro">O banco não devolveu o resultado deste semestre.</Aviso>}

      {r && (
        <>
          <Resumo r={r} />
          <RegraDeOuro r={r} />
          <Baias r={r} />
          <ListaMetas r={r} />
        </>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold text-ink">Como o resultado chega</h2>
        <Info>
          <p>
            Os três caminhos estão montados e desligados até a Maria escolher. Ligado, o WhatsApp vai para o grupo de resumos pelo
            robô e o e-mail para o endereço que ela indicar, no dia marcado. O painel é esta aba. A mensagem e o e-mail abaixo são
            exatamente o que sairia hoje para o semestre escolhido.
          </p>
        </Info>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {canais.map((c) => (
          <CartaoCanal key={c.canal} c={c} grupoNome={grupoNome} />
        ))}
      </div>
      {(texto || html) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {texto && <PreviaWhatsapp texto={texto} />}
          {html && <PreviaEmail html={html} />}
        </div>
      )}
      {envios.length > 0 && (
        <section aria-label="Últimos envios" className="flex flex-col gap-2 rounded-card border border-rule bg-paper p-4 shadow-card">
          <h3 className="text-base font-bold text-ink">Últimos envios</h3>
          <ul className="flex flex-col text-sm">
            {envios.map((e) => {
              const okEnvio = e.statusHttp != null && e.statusHttp >= 200 && e.statusHttp < 300;
              return (
                <li key={`${e.canal}-${e.referencia}`} className="flex flex-wrap gap-x-3 border-t border-rule py-2 first:border-t-0">
                  <span className="w-28 shrink-0 tabular-nums text-ink-2">{horaBR(e.enviadoEm)}</span>
                  <span className="flex-1 text-ink">{ROTULO_CANAL[e.canal]}</span>
                  <span className={cn('font-semibold', okEnvio ? 'text-sage' : e.statusHttp == null && !e.erro ? 'text-ink-2' : 'text-erro')}>
                    {okEnvio ? 'enviado' : e.statusHttp == null && !e.erro ? 'aguardando' : 'falhou'}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold text-ink">Lançamentos do semestre</h2>
        <Info>
          <p>
            Vistoria e escritório: nota de 0 a 10, entra a média do semestre (os quesitos ficam a definir pela Maria). CBT: o laudo
            mensal do laticínio, em mil UFC/mL. CCS individual: quantas cabras ficaram até 1 milhão e quantas foram analisadas, a cada
            dois meses. Contagem: se a contagem do rebanho bateu com o sistema; vale a última do semestre. Baias: uma conferência por mês; vale a última do mês.
          </p>
        </Info>
      </div>
      <section aria-label="Novo lançamento" className="flex flex-col gap-4 rounded-card border border-rule bg-paper p-4 shadow-card">
        <FormLancamento key={periodo} dataPadrao={dataPadrao} hoje={hoje} />
      </section>
      <section aria-label="Lançamentos" className="flex flex-col gap-2 rounded-card border border-rule bg-paper p-4 shadow-card">
        <ListaLancamentos lancamentos={lancamentos} />
      </section>
    </div>
  );
}

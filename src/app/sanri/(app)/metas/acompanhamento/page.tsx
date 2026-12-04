import { MetasAcompanhamento } from '@/components/sanri/MetasAcompanhamento';
import { hojeBrasilia } from '@/lib/sanri/avisos';
import { chavePeriodo, periodoDe, periodos, periodoValido } from '@/lib/sanri/metas-acompanhamento';
import { getMetas } from '@/lib/sanri/metas-acompanhamento-queries';
import { exigirSessao } from '@/lib/sanri/sessao';

export const dynamic = 'force-dynamic';

export default async function MetasAcompanhamentoPage({ searchParams }: { searchParams: Promise<{ semestre?: string }> }) {
  await exigirSessao();
  const hoje = hojeBrasilia();
  const periodo = periodoValido((await searchParams).semestre, hoje) ?? periodoDe(hoje);
  const leitura = await getMetas(periodo);
  return (
    <MetasAcompanhamento
      {...leitura}
      periodo={chavePeriodo(periodo)}
      atual={chavePeriodo(periodoDe(hoje))}
      opcoes={periodos(hoje).map(chavePeriodo)}
      hoje={hoje}
    />
  );
}

import { MetasPainel } from '@/components/sanri/MetasPainel';
import { exigirSessao } from '@/lib/sanri/sessao';

export default async function MetasPage() {
  await exigirSessao();
  return <MetasPainel />;
}

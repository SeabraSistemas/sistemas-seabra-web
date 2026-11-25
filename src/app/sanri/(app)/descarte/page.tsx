import { DescartePainel } from '@/components/sanri/DescartePainel';
import { exigirSessao } from '@/lib/sanri/sessao';

export default async function DescartePage() {
  await exigirSessao();
  return <DescartePainel />;
}

import { FechamentoPainel } from '@/components/sanri/FechamentoPainel';
import { exigirSessao } from '@/lib/sanri/sessao';

export default async function FechamentoPage() {
  await exigirSessao();
  return <FechamentoPainel />;
}

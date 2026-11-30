import { redirect } from 'next/navigation';
import { OlxAdmin } from '@/components/olx/OlxAdmin';
import { sessaoAtual } from '@/lib/olx/acesso';

export const dynamic = 'force-dynamic';

export default async function OlxAdminPage() {
  const eu = await sessaoAtual().catch(() => null);
  if (!eu) redirect('/olx/entrar');
  if (eu.papel !== 'admin') redirect('/olx');
  return <OlxAdmin />;
}

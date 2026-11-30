import { redirect } from 'next/navigation';
import { OlxPainel } from '@/components/olx/OlxPainel';
import { sessaoAtual } from '@/lib/olx/acesso';

/** Painel do cliente: o que buscar, a mensagem, o ritmo e o funil. O administrador abre o de qualquer cliente com ?c=<id>. */
export const dynamic = 'force-dynamic';

export default async function OlxPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const eu = await sessaoAtual().catch(() => null);
  if (!eu) redirect('/olx/entrar');
  const { c } = await searchParams;
  const alvo = eu.papel === 'admin' && typeof c === 'string' && /^[a-z0-9_-]{1,40}$/i.test(c) && c !== eu.id ? c : null;
  return <OlxPainel eu={{ nome: eu.nome, papel: eu.papel }} alvo={alvo} />;
}

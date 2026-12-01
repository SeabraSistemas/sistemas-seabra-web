import { RevisaoLactacoes } from '@/components/bianchi/RevisaoLactacoes';

export const dynamic = 'force-dynamic';

/**
 * A anon key é pública por design (vai no APK e no app web); aqui ela só vai
 * para o navegador por prop, porque no projeto do site a variável não tem o
 * prefixo NEXT_PUBLIC_. Nunca a service_role.
 */
export default function BianchiPage() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const anon = process.env.SUPABASE_ANON_KEY ?? '';
  if (!url || !anon) {
    return (
      <main className="flex min-h-svh items-center justify-center px-4">
        <p className="text-ink-1">Painel temporariamente indisponível.</p>
      </main>
    );
  }
  return <RevisaoLactacoes supabaseUrl={url} anonKey={anon} />;
}

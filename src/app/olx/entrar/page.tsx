import { redirect } from 'next/navigation';
import { sessaoAtual } from '@/lib/olx/acesso';

export const dynamic = 'force-dynamic';

const ERROS: Record<string, string> = {
  credenciais: 'E-mail ou senha não conferem.',
  bloqueado: 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
  config: 'O serviço ainda não está configurado. Fale comigo.',
  servidor: 'Deu um erro do meu lado. Tente de novo em instantes.',
};

export default async function EntrarPage({ searchParams }: { searchParams: Promise<{ erro?: string; espera?: string }> }) {
  const eu = await sessaoAtual().catch(() => null);
  if (eu) redirect(eu.papel === 'admin' ? '/olx/admin' : '/olx');
  const { erro, espera } = await searchParams;
  const minutos = espera ? Math.max(1, Math.ceil(Number(espera) / 60)) : null;
  const mensagem = erro ? (erro === 'bloqueado' && minutos ? `Muitas tentativas seguidas. Tente de novo em ${minutos} min.` : (ERROS[erro] ?? ERROS.credenciais)) : null;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-5 py-10">
      <div className="space-y-2">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Sistema Seabra</p>
        <h1 className="font-display text-4xl">Prospecção OLX</h1>
        <p className="text-justify text-sm text-muted-foreground hyphens-auto">
          O robô procura os anúncios que você escolheu, manda a primeira mensagem no ritmo de uma pessoa e avisa quando o vendedor responde. Você entra só para assumir a
          conversa.
        </p>
      </div>
      <form method="post" action="/olx/api/entrar" className="space-y-4 rounded-xl border border-border bg-card p-5">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-muted-foreground">E-mail</span>
          <input name="email" type="email" required autoComplete="username" className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm" />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-medium text-muted-foreground">Senha</span>
          <input name="senha" type="password" required autoComplete="current-password" className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm" />
        </label>
        {mensagem && <p className="rounded-md bg-red-500/15 p-2 text-sm text-red-300">{mensagem}</p>}
        <button type="submit" className="h-10 w-full rounded-md bg-foreground text-sm font-medium text-background">
          Entrar
        </button>
      </form>
      <p className="text-justify text-xs text-muted-foreground hyphens-auto">
        O acesso é criado por mim quando você contrata o serviço. Esqueceu a senha? Me chame que eu gero uma provisória.
      </p>
    </main>
  );
}

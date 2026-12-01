import type { Metadata } from 'next';
import { IBM_Plex_Mono, Schibsted_Grotesk } from 'next/font/google';
import './painel.css';

/**
 * Área privada da Casa Bianchi (fazenda 238), fora do [locale]: root layout
 * próprio, sem next-intl e sem cabeçalho do site público. Mesma base visual do
 * /sanri (painel.css copiado).
 *
 * Login com o e-mail e a senha do APP (Supabase Auth). Toda leitura e escrita
 * passa pelas funções `revisao_lactacao_*` do banco, chamadas com a sessão do
 * próprio produtor — é o banco que confere quem pode ver e gravar.
 */
const schibsted = Schibsted_Grotesk({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const plexMono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = {
  title: 'Casa Bianchi Ovinos',
  robots: { index: false, follow: false },
};

export default function BianchiLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${schibsted.variable} ${plexMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}

import type { Metadata } from 'next';
import { Deck } from '@/components/apresentacao/Deck';
import { montarSlidesProjecao } from '@/components/apresentacao/montarSlides';
import { plano2027 } from '@/data/apresentacoes/plano-2027';
import { requireAdmSession } from '@/lib/adm/guard';

export const metadata: Metadata = {
  title: 'Plano 2027',
  description: 'Plano de negócio para 2027.',
  robots: { index: false, follow: false },
};

// Conteúdo pessoal (números e estratégia): nada de cache no CDN.
export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * Plano de negócio 2027 em slides. Conteúdo: src/data/apresentacoes/plano-2027.ts.
 * Em produção só abre com sessão do /adm (sem sessão, vai para /adm/login);
 * no `next dev` local abre direto, para conferir o layout.
 */
export default async function Plano2027() {
  if (process.env.NODE_ENV === 'production') await requireAdmSession();

  return (
    <Deck
      titulo={plano2027.titulo}
      slides={montarSlidesProjecao(plano2027)}
      canal="deck:plano-2027"
    />
  );
}

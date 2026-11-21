'use client';

import { useEffect } from 'react';

/** Abre a lista recolhível de referências quando se clica numa citação [R29 p.141] e rola até a fonte. */
export function AbrirReferencias() {
  useEffect(() => {
    function abrir(id: string) {
      const alvo = document.getElementById(id);
      const caixa = alvo?.closest('details');
      if (caixa && !caixa.open) caixa.open = true;
      // espera o <details> abrir e a página crescer antes de rolar
      requestAnimationFrame(() => requestAnimationFrame(() => alvo?.scrollIntoView({ block: 'center' })));
    }
    function aoClicar(e: MouseEvent) {
      const a = (e.target as HTMLElement | null)?.closest('a[href^="#ref-"]');
      if (!a) return;
      e.preventDefault();
      const id = a.getAttribute('href')!.slice(1);
      history.replaceState(null, '', `#${id}`);
      abrir(id);
    }
    document.addEventListener('click', aoClicar);
    if (location.hash.startsWith('#ref-')) abrir(location.hash.slice(1));
    return () => document.removeEventListener('click', aoClicar);
  }, []);
  return null;
}

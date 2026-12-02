import { versaoMenor } from '@/lib/olx/extensao';
import type { EstadoRobo } from '@/lib/olx/tipos';

/** Tira a pausa automática que a extensão pôs ao ver bloqueio ou verificação da OLX. */
export function soltarPausa(e: EstadoRobo): EstadoRobo {
  return { ...e, pausadoAte: 0, ultimoErro: null, sessao: e.sessao === 'verificacao' ? 'desconhecida' : e.sessao };
}

/**
 * A extensão deu sinal. Se ela subiu de versão durante uma pausa automática, a pausa sai: quem decidiu foi a versão
 * anterior, e a nova confere a página de novo (e pausa de novo se a verificação for de verdade). Em 02/12/2026 o
 * primeiro cliente ficou 6 horas parado por um falso CAPTCHA da 0.3.2 mesmo depois de instalar a 0.3.4.
 */
export function marcarPresenca(e: EstadoRobo, versao: string | null, agora: number): EstadoRobo {
  const subiu = versao != null && e.extensaoVersao != null && versaoMenor(e.extensaoVersao, versao);
  const visto: EstadoRobo = { ...e, extensaoVistaEm: agora, extensaoVersao: versao ?? e.extensaoVersao };
  return subiu && e.pausadoAte > agora ? soltarPausa(visto) : visto;
}

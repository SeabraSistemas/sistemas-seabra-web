import type { Lead } from '@/lib/olx/tipos';

const DIA = 86_400_000;

/** Quem foi enviado há mais de `dias` sem resposta vira "descartado" e sai do monitoramento. */
export function expirarSemResposta(leads: Lead[], agora: number, dias: number): { leads: Lead[]; expirados: number } {
  let expirados = 0;
  const novos = leads.map((l) => {
    if (l.status === 'enviado' && l.enviadoEm != null && agora - l.enviadoEm > dias * DIA) {
      expirados++;
      return { ...l, status: 'descartado' as const, motivo: `sem resposta em ${dias} dias` };
    }
    return l;
  });
  return { leads: novos, expirados };
}

/** Os que ainda valem uma olhada no chat. */
export const emMonitoramento = (leads: Lead[]) => leads.filter((l) => l.status === 'enviado');

/**
 * O funil de cada cliente mora num documento só; sem poda, os anúncios ignorados (a maioria do que a busca
 * traz) fariam o documento crescer para sempre. Some só o ignorado antigo: quem recebeu mensagem nunca
 * sai, para o robô jamais escrever duas vezes para o mesmo anúncio.
 */
export function podarLeads(leads: Lead[], agora: number, limite = 3000, diasIgnorado = 21): Lead[] {
  if (leads.length <= limite) return leads;
  const corte = agora - diasIgnorado * DIA;
  const semVelhos = leads.filter((l) => !(l.status === 'ignorado' && l.encontradoEm < corte));
  if (semVelhos.length <= limite) return semVelhos;
  // Ainda grande: tira os ignorados mais antigos até caber.
  const ignorados = semVelhos.filter((l) => l.status === 'ignorado').sort((a, b) => a.encontradoEm - b.encontradoEm);
  const sobra = new Set(ignorados.slice(0, semVelhos.length - limite).map((l) => l.id));
  return semVelhos.filter((l) => !sobra.has(l.id));
}

export interface Resumo {
  porStatus: Record<Lead['status'], number>;
  enviados: number;
  responderam: number;
  /** Respostas / (respostas + descartados sem resposta + ainda aguardando) entre os enviados de verdade. */
  taxaResposta: number | null;
  /** Mediana, em horas, entre o envio e a resposta. */
  medianaHorasAteResposta: number | null;
}

export function resumo(leads: Lead[]): Resumo {
  const porStatus: Resumo['porStatus'] = { fila: 0, enviado: 0, respondeu: 0, descartado: 0, ignorado: 0, erro: 0 };
  for (const l of leads) porStatus[l.status]++;
  const reais = leads.filter((l) => l.real && l.enviadoEm != null);
  const responderam = reais.filter((l) => l.status === 'respondeu').length;
  const horas = reais
    .filter((l) => l.status === 'respondeu' && l.respondeuEm != null)
    .map((l) => ((l.respondeuEm as number) - (l.enviadoEm as number)) / 3_600_000)
    .sort((a, b) => a - b);
  const mediana = horas.length === 0 ? null : horas.length % 2 ? horas[(horas.length - 1) / 2] : (horas[horas.length / 2 - 1] + horas[horas.length / 2]) / 2;
  return {
    porStatus,
    enviados: reais.length,
    responderam,
    taxaResposta: reais.length === 0 ? null : responderam / reais.length,
    medianaHorasAteResposta: mediana,
  };
}

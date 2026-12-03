import { aplicarRegras } from '@/lib/olx/filtro';
import type { Anuncio, Busca, Config, Lead } from '@/lib/olx/tipos';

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

/**
 * Buscas cujas exigências (preço, palavras no título, cidades, idade, particular…) mudaram de uma configuração para a
 * outra. As duas passaram por normalizarConfig, então comparar o JSON das regras é estável.
 */
export function buscasComRegrasNovas(antes: Config, depois: Config): string[] {
  // As marcas de caminhão são conferidas pelo título, como as regras: mudar a escolha também reavalia.
  const chave = (b: Busca) => JSON.stringify([b.regras, b.montada?.categoria === 'caminhoes' ? b.montada.marcas : null]);
  const velhas = new Map(antes.buscas.map((b) => [b.id, chave(b)]));
  return depois.buscas.filter((b) => velhas.has(b.id) && velhas.get(b.id) !== chave(b)).map((b) => b.id);
}

/**
 * As exigências dessas buscas mudaram: o que ainda não recebeu mensagem de verdade é conferido de novo.
 *
 * - Ignorados são esquecidos. A próxima leitura da busca acha os mesmos anúncios e aplica as exigências novas com o
 *   card inteiro (patrocinado, vendedor, data de publicação), que o lead não guarda. Assim afrouxar uma regra recupera
 *   o que ela tinha barrado.
 * - Os prontos para enviar (e os do ensaio antigo, que só digitava) ficam e são conferidos com o que o lead guarda:
 *   título, preço e cidade. Quem não passa vira ignorado com o motivo; quem passa fica pronto. Não são apagados porque
 *   um deles pode estar sendo enviado neste minuto, e o resultado precisa achar o lead para não mandar de novo depois.
 *   Vendedor profissional ainda é barrado na hora do envio; a idade do anúncio só a próxima releitura confere.
 */
export function reavaliarComRegrasNovas(leads: Lead[], buscas: Busca[], agora: number): { leads: Lead[]; esquecidos: number; barrados: number } {
  const porId = new Map(buscas.map((b) => [b.id, b]));
  let barrados = 0;
  const ficam: Lead[] = [];
  for (const l of leads) {
    const b = porId.get(l.buscaId);
    const r = b?.regras;
    if (!b || !r || l.real) {
      ficam.push(l);
      continue;
    }
    if (l.status === 'ignorado' && l.enviadoEm == null) continue;
    const pronto = l.status === 'fila' || l.status === 'enviado';
    if (!pronto) {
      ficam.push(l);
      continue;
    }
    const guardado: Anuncio = { id: l.id, url: l.url, titulo: l.titulo, preco: l.preco, km: null, ano: null, cidade: l.cidade, patrocinado: false, publicadoEm: null, vendedor: null };
    const v = aplicarRegras(guardado, { ...r, idadeMaxDias: null }, agora, b.montada);
    if (!v.ok) barrados++;
    ficam.push(v.ok ? (l.status === 'fila' ? l : { ...l, status: 'fila', enviadoEm: null, mensagem: null, motivo: null }) : { ...l, status: 'ignorado', motivo: v.motivo, enviadoEm: null, mensagem: null });
  }
  return { leads: ficam, esquecidos: leads.length - ficam.length, barrados };
}

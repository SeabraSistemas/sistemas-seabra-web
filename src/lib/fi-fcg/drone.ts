/** Envio de vídeos e imagens de drone do painel FI/FCG (bucket `painel-drone`). Sem dependências de servidor: serve ao browser e aos testes. */
export const BUCKET_DRONE = 'painel-drone';
export const LIMITE_BYTES = 5 * 1024 * 1024 * 1024; // teto do envio simples do Supabase Storage

export const TIPOS_ACEITOS: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
  'video/x-matroska': 'mkv',
  'image/jpeg': 'jpg',
  'image/png': 'png',
};

const POR_EXTENSAO: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
};

/** Alguns navegadores deixam o tipo do arquivo em branco: nesse caso vale a extensão. */
export function tipoDoArquivo(nome: string, tipo: string): string | null {
  if (tipo && TIPOS_ACEITOS[tipo]) return tipo;
  const ext = nome.toLowerCase().split('.').pop() ?? '';
  return POR_EXTENSAO[ext] ?? null;
}

export function nomeSeguro(nome: string): string {
  const base = nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/^[._]+/, '')
    .slice(-80);
  return base || 'arquivo';
}

/** Caminho no bucket: <propriedade|geral>/<aaaa-mm-dd>/<id>-<nome>. */
export function caminhoDoEnvio(id: string, propriedadeId: number | null, nome: string, hoje = new Date()): string {
  const dia = hoje.toISOString().slice(0, 10);
  return `${propriedadeId ?? 'geral'}/${dia}/${id}-${nomeSeguro(nome)}`;
}

export function validarEnvio(nome: string, tipo: string, tamanho: number): { ok: true; tipo: string } | { ok: false; erro: string } {
  const t = tipoDoArquivo(nome, tipo);
  if (!t) return { ok: false, erro: 'Esse tipo de arquivo não serve. Mande vídeo (mp4, mov, webm, mkv) ou imagem (jpg, png).' };
  if (!Number.isFinite(tamanho) || tamanho <= 0) return { ok: false, erro: 'Arquivo vazio.' };
  if (tamanho > LIMITE_BYTES) return { ok: false, erro: 'Passa de 5 GB. Corte o vídeo em partes e mande de novo.' };
  return { ok: true, tipo: t };
}

export function tamanhoLegivel(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1).replace('.', ',')} GB`;
  if (bytes >= 1024 ** 2) return `${Math.round(bytes / 1024 ** 2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

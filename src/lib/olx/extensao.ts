/**
 * Versões da extensão do Chrome (scripts/olx-extensao/manifest.json). A atual é a do pacote que o painel
 * oferece para baixar; abaixo da mínima a extensão avisa o cliente para baixar de novo.
 * Ao editar a extensão: subir a versão no manifest, aqui, e rodar scripts/olx-extensao-empacotar.sh.
 */
export const VERSAO_ATUAL_EXTENSAO = '0.2.0';
export const VERSAO_MINIMA_EXTENSAO = '0.2.0';
export const ARQUIVO_EXTENSAO = `/olx/prospeccao-olx-${VERSAO_ATUAL_EXTENSAO}.zip`;

/** "0.10.1" > "0.9.9": compara número a número. */
export function versaoMenor(a: string | null, b: string): boolean {
  if (!a) return true;
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x < y;
  }
  return false;
}

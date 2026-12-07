/**
 * Versões da extensão do Chrome (scripts/olx-extensao/manifest.json). A atual é a do pacote que o painel
 * oferece para baixar; abaixo da mínima a extensão avisa o cliente para baixar de novo.
 * Ao editar a extensão: subir a versão no manifest, aqui, e rodar scripts/olx-extensao-empacotar.sh.
 */
export const VERSAO_ATUAL_EXTENSAO = '0.3.8';
/**
 * Abaixo da mínima o painel não dá tarefa. 0.3.7: até a 0.3.6 o envio travava com a janela do robô escondida (no Windows
 * ela nasce atrás da janela em uso e o Chrome atrasa o relógio da página), e a 0.3.4 lia zero anúncios em janela estreita.
 */
export const VERSAO_MINIMA_EXTENSAO = '0.3.7';
export const ARQUIVO_EXTENSAO = `/olx/prospeccao-olx-${VERSAO_ATUAL_EXTENSAO}.zip`;

/**
 * Página da extensão na Chrome Web Store (visibilidade "não listada": só instala quem tem o link). Vazio enquanto a
 * loja não aprova; com o link, o painel oferece a loja primeiro e o zip vira "instalação manual".
 * Passo a passo da publicação: scripts/olx-loja/LOJA.md.
 */
export const LOJA_EXTENSAO: string = '';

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

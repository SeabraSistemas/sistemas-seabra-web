'use client';

import { useState } from 'react';
import { Check, ChevronRight, Copy, Download, ExternalLink, FileArchive, Folder, Trash2 } from 'lucide-react';
import { ARQUIVO_EXTENSAO, VERSAO_ATUAL_EXTENSAO } from '@/lib/olx/extensao';

const ZIP = ARQUIVO_EXTENSAO.split('/').pop() ?? 'prospeccao-olx.zip';
const PASTA = 'prospeccao-olx';
const ENDERECO = 'chrome://extensions';
/** O nome que o Chrome mostra na lista de extensões (manifest.json). */
const NOME = 'Prospecção Seabra para OLX';

/** "Downloads › prospeccao-olx-0.3.4.zip": onde a coisa está no computador. */
function Caminho({ pasta, item, arquivo, apagar }: { pasta: string; item: string; arquivo?: boolean; apagar?: boolean }) {
  const Icone = arquivo ? FileArchive : Folder;
  return (
    <span className="inline-flex flex-wrap items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-1 font-mono text-xs">
      <Folder className="size-3.5 text-muted-foreground" /> {pasta} <ChevronRight className="size-3 text-muted-foreground" /> <Icone className="size-3.5" /> <strong className={apagar ? 'line-through' : undefined}>{item}</strong>
      {apagar && <Trash2 className="size-3.5 text-red-300" />}
    </span>
  );
}

function Passo({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-medium text-background">{n}</span>
      <div className="min-w-0 flex-1 space-y-2 pt-0.5">{children}</div>
    </li>
  );
}

/** chrome://extensions com o botão de copiar (o Chrome não abre esse endereço por link). */
function Endereco() {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(ENDERECO);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2_000);
    } catch {
      setCopiado(false);
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <code className="rounded bg-muted px-2 py-1">{ENDERECO}</code>
      <button type="button" onClick={copiar} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:border-foreground/60">
        {copiado ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} {copiado ? 'Copiado' : 'Copiar'}
      </button>
    </div>
  );
}

/**
 * Instalação da extensão pelo .zip, um passo por linha: onde o arquivo cai, como abrir, onde guardar a pasta e como
 * carregar no Chrome. Com `antiga` (a versão que a conta viu por último é anterior à atual), começa removendo a antiga:
 * as duas ligadas no mesmo Chrome pegariam as mesmas tarefas, e a pasta nova vai para o lugar da velha.
 * Usada na configuração guiada e na aba Extensão do painel.
 */
export function InstalarExtensao({ email, antiga }: { email?: string; antiga?: string | null }) {
  // Só roda no navegador (o painel abre depois de ler os dados), então dá para olhar o sistema na hora.
  const [windows] = useState(() => typeof navigator !== 'undefined' && /Windows/i.test(navigator.userAgent));
  const k = antiga ? 1 : 0;

  return (
    <ol className="space-y-4 text-sm">
      {antiga && (
        <Passo n={1}>
          <p>
            Remova a versão antiga ({antiga}). Abra uma aba nova no Chrome, cole este endereço e aperte Enter:
          </p>
          <Endereco />
          <p className="text-justify hyphens-auto">
            Em <strong>{NOME}</strong>, clique em <strong>Remover</strong> e confirme. Depois apague a pasta antiga <strong>{PASTA}</strong> (fica em <strong>Documentos</strong> ou em <strong>Downloads</strong>).
          </p>
          <div>
            <Caminho pasta="Documentos" item={PASTA} apagar />
          </div>
        </Passo>
      )}
      <Passo n={1 + k}>
        <a href={ARQUIVO_EXTENSAO} download className="inline-flex items-center gap-2 rounded-md bg-foreground px-3 py-1.5 font-medium text-background">
          <Download className="size-4" /> Baixar a extensão ({VERSAO_ATUAL_EXTENSAO})
        </a>
        <div>
          <Caminho pasta="Downloads" item={ZIP} arquivo />
        </div>
      </Passo>
      <Passo n={2 + k}>
        <p className="text-justify hyphens-auto">
          {windows ? (
            <>
              Abra a pasta <strong>Downloads</strong>, clique com o botão direito em <strong>{ZIP}</strong> e escolha <strong>Extrair tudo</strong>. Dentro do que abrir está a
              pasta <strong>{PASTA}</strong>.
            </>
          ) : (
            <>
              Abra a pasta <strong>Downloads</strong> e dê dois cliques em <strong>{ZIP}</strong>. Aparece a pasta <strong>{PASTA}</strong>.
            </>
          )}
        </p>
      </Passo>
      <Passo n={3 + k}>
        <p className="text-justify hyphens-auto">
          Arraste a pasta <strong>{PASTA}</strong> para <strong>Documentos</strong> e não apague depois: o Chrome usa a extensão de dentro dela.
        </p>
        <div>
          <Caminho pasta="Documentos" item={PASTA} />
        </div>
      </Passo>
      <Passo n={4 + k}>
        {antiga ? (
          <p>
            Volte à aba <code className="rounded bg-muted px-1">{ENDERECO}</code>. O <strong>Modo do desenvolvedor</strong> continua ligado, no canto de cima, à direita.
          </p>
        ) : (
          <>
            <p>Abra uma aba nova no Chrome, cole este endereço e aperte Enter:</p>
            <Endereco />
            <p>
              Ligue o <strong>Modo do desenvolvedor</strong>, no canto de cima, à direita.
            </p>
          </>
        )}
      </Passo>
      <Passo n={5 + k}>
        <p className="text-justify hyphens-auto">
          Clique em <strong>Carregar sem compactação</strong> e escolha a pasta <strong>{PASTA}</strong> que está em Documentos (a que tem o arquivo manifest.json dentro).
        </p>
      </Passo>
      <Passo n={6 + k}>
        <p className="text-justify hyphens-auto">
          Recarregue esta página no mesmo Chrome.
          {email && (
            <>
              {' '}
              A extensão entra sozinha em <strong className="hyphens-none">{email}</strong>. Se não entrar, clique no ícone dela na barra (peça de quebra-cabeça) e entre com esse e-mail e a senha deste
              painel.
            </>
          )}
        </p>
      </Passo>
      <Passo n={7 + k}>
        <p>Entre na sua conta da OLX nesse mesmo Chrome.</p>
        <a href="https://www.olx.com.br" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-muted-foreground underline hover:text-foreground">
          Abrir a OLX <ExternalLink className="size-3" />
        </a>
      </Passo>
    </ol>
  );
}

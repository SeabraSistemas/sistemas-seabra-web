'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FAZENDAS } from '@/lib/fi-fcg/meta/fazendas';
import { tamanhoLegivel, validarEnvio } from '@/lib/fi-fcg/drone';

type Estado = 'espera' | 'enviando' | 'ok' | 'erro';
interface Item {
  chave: number;
  arquivo: File;
  estado: Estado;
  pct: number;
  erro?: string;
}

/** Envia o arquivo direto ao Storage pelo endereço assinado, com barra de progresso. */
function enviar(url: string, arquivo: File, progresso: (pct: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append('cacheControl', '3600');
    form.append('', arquivo);
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.upload.onprogress = (e) => e.lengthComputable && progresso(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(xhr.status === 413 ? 'O servidor recusou pelo tamanho.' : 'O envio falhou.')));
    xhr.onerror = () => reject(new Error('A conexão caiu.'));
    xhr.send(form);
  });
}

export function DroneEnvio() {
  const router = useRouter();
  const [itens, setItens] = useState<Item[]>([]);
  const [faz, setFaz] = useState<string>('');
  const [dataVoo, setDataVoo] = useState('');
  const [obs, setObs] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const seq = useRef(0);
  const entrada = useRef<HTMLInputElement>(null);

  const atualiza = (chave: number, p: Partial<Item>) => setItens((l) => l.map((i) => (i.chave === chave ? { ...i, ...p } : i)));

  function escolher(files: FileList | null) {
    if (!files) return;
    const novos: Item[] = [];
    for (const f of Array.from(files)) {
      const v = validarEnvio(f.name, f.type, f.size);
      novos.push({ chave: ++seq.current, arquivo: f, estado: v.ok ? 'espera' : 'erro', pct: 0, erro: v.ok ? undefined : v.erro });
    }
    setItens((l) => [...l, ...novos]);
    if (entrada.current) entrada.current.value = '';
  }

  async function enviarTodos() {
    setOcupado(true);
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', aviso);
    for (const it of itens.filter((i) => i.estado === 'espera' || (i.estado === 'erro' && !i.erro?.includes('não serve') && !i.erro?.includes('5 GB')))) {
      atualiza(it.chave, { estado: 'enviando', pct: 0, erro: undefined });
      try {
        const r = await fetch('/FI_FCG/api/drone/iniciar', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ nome: it.arquivo.name, tipo: it.arquivo.type, tamanho: it.arquivo.size, propriedadeId: faz ? Number(faz) : null, dataVoo: dataVoo || null, observacao: obs || null }),
        });
        const j = (await r.json()) as { id?: string; url?: string; erro?: string };
        if (!r.ok || !j.url || !j.id) throw new Error(j.erro ?? 'Não consegui abrir o envio.');
        await enviar(j.url, it.arquivo, (pct) => atualiza(it.chave, { pct }));
        const c = await fetch('/FI_FCG/api/drone/concluir', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: j.id }) });
        if (!c.ok) throw new Error(((await c.json()) as { erro?: string }).erro ?? 'Não consegui confirmar o envio.');
        atualiza(it.chave, { estado: 'ok', pct: 100 });
      } catch (e) {
        atualiza(it.chave, { estado: 'erro', erro: e instanceof Error ? e.message : 'O envio falhou.' });
      }
    }
    window.removeEventListener('beforeunload', aviso);
    setOcupado(false);
    router.refresh();
  }

  const pendentes = itens.filter((i) => i.estado === 'espera' || (i.estado === 'erro' && !i.erro?.includes('não serve') && !i.erro?.includes('5 GB'))).length;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm">
          <span className="font-semibold">Fazenda</span>
          <select value={faz} onChange={(e) => setFaz(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-600 bg-transparent px-2 py-2">
            <option value="">Não sei / as duas</option>
            {FAZENDAS.map((f) => (
              <option key={f.id} value={f.id}>{f.nome}</option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="font-semibold">Dia do voo</span>
          <input type="date" value={dataVoo} onChange={(e) => setDataVoo(e.target.value)} className="mt-1 w-full rounded-md border border-zinc-600 bg-transparent px-2 py-2" />
        </label>
        <label className="text-sm">
          <span className="font-semibold">Observação</span>
          <input value={obs} onChange={(e) => setObs(e.target.value)} maxLength={500} placeholder="Opcional" className="mt-1 w-full rounded-md border border-zinc-600 bg-transparent px-2 py-2" />
        </label>
      </div>

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          escolher(e.dataTransfer.files);
        }}
        className="rounded-xl border-2 border-dashed border-zinc-500/70 p-6 text-center"
      >
        <button type="button" onClick={() => entrada.current?.click()} disabled={ocupado} className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          Escolher vídeos ou imagens
        </button>
        <p className="mt-2 text-xs text-zinc-400">Ou arraste para cá. Até 5 GB cada.</p>
        <input ref={entrada} type="file" multiple accept="video/*,image/jpeg,image/png,.mkv,.mov" className="hidden" onChange={(e) => escolher(e.target.files)} />
      </div>

      {itens.length > 0 && (
        <ul className="space-y-2">
          {itens.map((i) => (
            <li key={i.chave} className="rounded-md border border-zinc-700 p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="break-all font-medium">{i.arquivo.name}</span>
                <span className="text-xs text-zinc-400">{tamanhoLegivel(i.arquivo.size)}</span>
              </div>
              {i.estado === 'enviando' && (
                <div className="mt-2">
                  <div className="h-2 overflow-hidden rounded bg-zinc-700"><div className="h-full bg-emerald-500" style={{ width: `${i.pct}%` }} /></div>
                  <p className="mt-1 text-xs text-zinc-400">{i.pct}%</p>
                </div>
              )}
              {i.estado === 'ok' && <p className="mt-1 text-xs text-emerald-400">Enviado</p>}
              {i.estado === 'erro' && <p className="mt-1 text-xs text-red-400">{i.erro}</p>}
              {i.estado === 'espera' && <p className="mt-1 text-xs text-zinc-400">Na fila</p>}
            </li>
          ))}
        </ul>
      )}

      {pendentes > 0 && (
        <div className="space-y-2">
          <button type="button" onClick={enviarTodos} disabled={ocupado} className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {ocupado ? 'Enviando…' : `Enviar ${pendentes} ${pendentes === 1 ? 'arquivo' : 'arquivos'}`}
          </button>
          {ocupado && <p className="text-xs text-amber-300">Deixe esta página aberta até terminar.</p>}
        </div>
      )}
    </div>
  );
}

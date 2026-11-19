import { exigirSessao } from '@/lib/fi-fcg/sessao';
import { publicClient } from '@/lib/adm/supabase-admin';
import { FAZENDAS, PRODUTOR_ID } from '@/lib/fi-fcg/meta/fazendas';
import { tamanhoLegivel } from '@/lib/fi-fcg/drone';
import { DroneEnvio } from '@/components/fi-fcg/drone/DroneEnvio';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Drone' };

interface Envio {
  id: string;
  propriedade_id: number | null;
  nome_original: string;
  tipo: string;
  tamanho_bytes: number;
  data_voo: string | null;
  observacao: string | null;
  enviado_em: string;
}

function dia(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

export default async function DronePage() {
  await exigirSessao();
  const supa = publicClient();
  let envios: Envio[] = [];
  if (supa) {
    const { data } = await supa
      .from('painel_drone_envio')
      .select('id, propriedade_id, nome_original, tipo, tamanho_bytes, data_voo, observacao, enviado_em')
      .eq('produtor_id', PRODUTOR_ID)
      .eq('status', 'ok')
      .order('enviado_em', { ascending: false })
      .limit(200);
    envios = (data ?? []) as Envio[];
  }
  const nomeFaz = (id: number | null) => FAZENDAS.find((f) => f.id === id)?.nome ?? 'As duas / não sei';

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-bold">Vídeos de drone</h1>
        <p className="mt-1 text-sm text-zinc-400">Envie aqui o que o drone gravou. Eu uso para treinar o modelo.</p>
        <div className="mt-4">
          <DroneEnvio />
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Já enviados ({envios.length})</h2>
        {envios.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-400">Nada enviado ainda.</p>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-700 rounded-md border border-zinc-700 text-sm">
            {envios.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div>
                  <p className="break-all font-medium">{e.nome_original}</p>
                  <p className="text-xs text-zinc-400">
                    {nomeFaz(e.propriedade_id)}
                    {e.data_voo ? ` · voo de ${dia(e.data_voo + 'T12:00:00Z')}` : ''}
                    {e.observacao ? ` · ${e.observacao}` : ''}
                  </p>
                </div>
                <span className="text-xs text-zinc-400">{tamanhoLegivel(Number(e.tamanho_bytes))} · enviado em {dia(e.enviado_em)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

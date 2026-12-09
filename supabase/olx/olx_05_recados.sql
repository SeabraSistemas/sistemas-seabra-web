-- ═════════════════════════════════════════════════════════════════════════════
-- olx_05_recados.sql — recados do administrador para o cliente do /olx
--
--   olx_recados   o que eu escrevo para um cliente, solto ou em resposta a um relato
--                 de "Bugs / melhorias". O painel do cliente mostra no mesmo botão, com
--                 o número dos que ele ainda não leu; lido_em marca quando ele abriu.
--
--   sobre         de qual relato é a resposta ("Seu bug de 02/12: …"), gravado na hora
--                 em que respondo, para o painel do cliente não precisar ler os relatos.
--
-- Mesmo cuidado do olx_01: RLS ligada sem policy e revoke de anon/authenticated (só a
-- service_role lê e grava). Idempotente.
-- ═════════════════════════════════════════════════════════════════════════════

create table if not exists public.olx_recados (
  id          uuid primary key default gen_random_uuid(),
  cliente_id  text not null references public.olx_clientes(id) on delete cascade,
  criado_em   timestamptz not null default now(),
  texto       text not null check (char_length(texto) between 1 and 4000),
  relato_id   uuid references public.olx_relatos(id) on delete set null,
  sobre       text check (sobre is null or char_length(sobre) <= 300),
  lido_em     timestamptz
);

create index if not exists olx_recados_cliente on public.olx_recados (cliente_id, criado_em desc);
create index if not exists olx_recados_criado on public.olx_recados (criado_em desc);

alter table public.olx_recados enable row level security;
revoke all on public.olx_recados from anon, authenticated;
grant all on public.olx_recados to service_role;

comment on table public.olx_recados is 'Recados do administrador para os clientes do /olx (soltos ou respostas a relatos). Acesso só pela service_role.';

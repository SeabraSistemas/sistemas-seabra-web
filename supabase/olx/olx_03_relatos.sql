-- ═════════════════════════════════════════════════════════════════════════════
-- olx_03_relatos.sql — "Relatar um problema" no painel do /olx
--
--   olx_relatos   o que o cliente contou (texto, digitado ou ditado), o print da tela
--                 (data URL JPEG, opcional) e o contexto que o painel junta sozinho
--                 (aba, versão da extensão, modo, último erro). O administrador vê e
--                 marca como resolvido em /olx/admin.
--
-- Mesmo cuidado do olx_01: RLS ligada sem policy e revoke de anon/authenticated (só a
-- service_role lê e grava). Idempotente.
-- ═════════════════════════════════════════════════════════════════════════════

create table if not exists public.olx_relatos (
  id            uuid primary key default gen_random_uuid(),
  cliente_id    text not null references public.olx_clientes(id) on delete cascade,
  criado_em     timestamptz not null default now(),
  texto         text not null default '' check (char_length(texto) <= 4000),
  contexto      jsonb not null default '{}'::jsonb,
  imagem        text check (imagem is null or (char_length(imagem) <= 1600000 and imagem ~ '^data:image/(jpeg|png|webp);base64,')),
  status        text not null default 'novo' check (status in ('novo', 'resolvido')),
  resolvido_em  timestamptz
);

-- A lista do admin vem sem a imagem; esta coluna diz se há print sem ler o print.
alter table public.olx_relatos add column if not exists tem_imagem boolean generated always as (imagem is not null) stored;

create index if not exists olx_relatos_criado on public.olx_relatos (criado_em desc);
create index if not exists olx_relatos_cliente on public.olx_relatos (cliente_id, criado_em desc);

alter table public.olx_relatos enable row level security;
revoke all on public.olx_relatos from anon, authenticated;
grant all on public.olx_relatos to service_role;

comment on table public.olx_relatos is 'Problemas relatados pelos clientes do /olx (texto, print e contexto). Acesso só pela service_role.';

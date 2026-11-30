-- ═════════════════════════════════════════════════════════════════════════════
-- olx_02_telegram.sql — avisos do /olx pelo Telegram (um bot só, para todos os clientes)
--
--   olx_clientes.telegram_*  chat que recebe os avisos de cada cliente. Quem liga é o
--                            próprio cliente, pelo link assinado do painel (/start).
--   olx_ajustes              ajustes do serviço inteiro. Hoje só a chave 'telegram':
--                            token e @ do bot, colados pelo administrador em /olx/admin.
--
-- Mesmo cuidado do olx_01: RLS ligada sem policy e revoke de anon/authenticated (o
-- token do bot nunca sai da service_role). Idempotente.
-- ═════════════════════════════════════════════════════════════════════════════

alter table public.olx_clientes
  add column if not exists telegram_chat_id text check (telegram_chat_id ~ '^-?[0-9]{1,20}$'),
  add column if not exists telegram_nome    text check (char_length(telegram_nome) <= 120);

create index if not exists olx_clientes_telegram on public.olx_clientes (telegram_chat_id) where telegram_chat_id is not null;

create table if not exists public.olx_ajustes (
  chave          text primary key check (chave ~ '^[a-z0-9_-]{1,40}$'),
  valor          jsonb not null,
  atualizado_em  timestamptz not null default now()
);

alter table public.olx_ajustes enable row level security;
revoke all on public.olx_ajustes from anon, authenticated;
grant all on public.olx_ajustes to service_role;

comment on table public.olx_ajustes is 'Ajustes do serviço /olx (ex.: bot do Telegram). Acesso só pela service_role.';

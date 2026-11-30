-- ═════════════════════════════════════════════════════════════════════════════
-- olx_01_servico.sql — serviço de prospecção na OLX (/olx), com uma conta por cliente
--
--   olx_clientes    quem contratou (e o administrador, id 'admin'). Senha só como
--                   scrypt; código da extensão só como sha256.
--   olx_dados       três documentos por cliente: config, estado (do robô) e leads
--                   (o funil). `versao` faz a gravação condicional: a extensão e o
--                   painel escrevem ao mesmo tempo sem um apagar o outro.
--   olx_tentativas  tentativas de login (trava contra força bruta). O e-mail vai
--                   como HMAC, nunca em texto.
--
-- Só a service_role mexe aqui (rotas /olx/api/*). RLS ligada e SEM nenhuma
-- policy, e revoke de anon/authenticated: a anon key que viaja no APK do app não
-- lê nem escreve nada disto. Idempotente.
-- ═════════════════════════════════════════════════════════════════════════════

create table if not exists public.olx_clientes (
  id               text primary key check (id ~ '^[a-z0-9_-]{1,40}$'),
  email            text not null unique check (char_length(email) between 3 and 254),
  nome             text not null check (char_length(nome) between 1 and 80),
  papel            text not null default 'cliente' check (papel in ('cliente', 'admin')),
  ativo            boolean not null default true,
  ativo_ate        timestamptz,
  senha_hash       text,
  geracao          integer not null default 1,
  ext_token_hash   text unique,
  notas            text not null default '' check (char_length(notas) <= 1000),
  criado_em        timestamptz not null default now(),
  ultimo_login_em  timestamptz
);

create table if not exists public.olx_dados (
  cliente_id     text not null references public.olx_clientes(id) on delete cascade,
  chave          text not null check (chave in ('config', 'estado', 'leads')),
  valor          jsonb not null,
  versao         integer not null default 1,
  atualizado_em  timestamptz not null default now(),
  primary key (cliente_id, chave)
);

create table if not exists public.olx_tentativas (
  id       bigint generated always as identity primary key,
  em       timestamptz not null default now(),
  ip       text,
  chave    text not null,
  sucesso  boolean not null
);
create index if not exists olx_tentativas_em on public.olx_tentativas (em);

alter table public.olx_clientes   enable row level security;
alter table public.olx_dados      enable row level security;
alter table public.olx_tentativas enable row level security;

revoke all on public.olx_clientes, public.olx_dados, public.olx_tentativas from anon, authenticated;
grant all on public.olx_clientes, public.olx_dados, public.olx_tentativas to service_role;

comment on table public.olx_clientes   is 'Clientes do serviço /olx (prospecção na OLX). Acesso só pela service_role.';
comment on table public.olx_dados      is 'Config, estado do robô e funil de cada cliente do /olx (gravação condicional por versao).';
comment on table public.olx_tentativas is 'Tentativas de login do /olx (trava de força bruta). E-mail só como HMAC.';

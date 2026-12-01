-- ═════════════════════════════════════════════════════════════════════════════
-- olx_04_relatos_tipo.sql — "Bugs / melhorias": o mesmo botão recebe bug e ideia
--
--   tipo   bug       algo deu errado (o que já existia: os relatos antigos ficam como bug)
--          melhoria  o cliente quer que o robô ou o painel faça algo novo
--
-- Idempotente.
-- ═════════════════════════════════════════════════════════════════════════════

alter table public.olx_relatos add column if not exists tipo text not null default 'bug';

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'olx_relatos_tipo_check') then
    alter table public.olx_relatos add constraint olx_relatos_tipo_check check (tipo in ('bug', 'melhoria'));
  end if;
end $$;

comment on column public.olx_relatos.tipo is 'bug = algo deu errado; melhoria = o cliente quer que o robô ou o painel faça algo novo.';

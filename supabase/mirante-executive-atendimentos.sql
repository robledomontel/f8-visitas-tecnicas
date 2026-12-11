create table public.mirante_atendimentos (
id uuid primary key default gen_random_uuid(), numero bigint generated always as identity unique,
data date not null default (now() at time zone 'America/Sao_Paulo')::date,
hora_chegada time, hora_saida time,
tipo text not null check(tipo in ('Preventiva','Corretiva','Emergencial')),
sistema text not null check(sistema in ('CFTV','Incêndio')),
problema text not null default '', servico text not null default '', observacao text not null default '',
shopping jsonb not null default '{"nome":"Mirante da Península"}'::jsonb,
assinatura text, criado_por uuid not null default auth.uid() references auth.users(id), criado_em timestamptz not null default now()
);
alter table public.mirante_atendimentos enable row level security;
revoke all on public.mirante_atendimentos from anon, authenticated;
grant select,insert,update,delete on public.mirante_atendimentos to authenticated;
grant usage,select on sequence public.mirante_atendimentos_numero_seq to authenticated;
create policy mirante_robledo on public.mirante_atendimentos for all to authenticated
using ((select auth.uid())='922c325a-19c7-45fc-958a-8c7e561a9a73'::uuid and private.usuario_f8_ativo())
with check ((select auth.uid())='922c325a-19c7-45fc-958a-8c7e561a9a73'::uuid and private.usuario_f8_ativo());

create table public.executive_atendimentos (
id uuid primary key default gen_random_uuid(), numero bigint generated always as identity unique,
data date not null default (now() at time zone 'America/Sao_Paulo')::date,
hora_chegada time, hora_saida time,
tipo text not null check(tipo in ('Preventiva','Corretiva','Emergencial')),
sistema text not null check(sistema in ('CFTV','Incêndio')),
problema text not null default '', servico text not null default '', observacao text not null default '',
shopping jsonb not null default '{"nome":"Executive Lake Center"}'::jsonb,
assinatura text, criado_por uuid not null default auth.uid() references auth.users(id), criado_em timestamptz not null default now()
);
alter table public.executive_atendimentos enable row level security;
revoke all on public.executive_atendimentos from anon, authenticated;
grant select,insert,update,delete on public.executive_atendimentos to authenticated;
grant usage,select on sequence public.executive_atendimentos_numero_seq to authenticated;
create policy executive_robledo on public.executive_atendimentos for all to authenticated
using ((select auth.uid())='922c325a-19c7-45fc-958a-8c7e561a9a73'::uuid and private.usuario_f8_ativo())
with check ((select auth.uid())='922c325a-19c7-45fc-958a-8c7e561a9a73'::uuid and private.usuario_f8_ativo());

-- 0001_base.sql: base da fase 1 do Painel POD.
--
-- Segurança (o banco precisa aguentar quem usa a chave pública direto na API):
--   * RLS ligado em todas as tabelas; políticas só para o papel `authenticated`
--     e só quando public.is_membro() é verdadeiro.
--   * `anon` não recebe nenhum privilégio (o Supabase concede ALL por padrão;
--     aqui isso é revogado tabela a tabela).
--   * `authenticated` recebe só o necessário; `membros` é somente leitura pelo
--     cliente (escrita só com a service role ou SQL manual).
--   * `service_role` (uso exclusivo no servidor) ignora o RLS, mas a plataforma
--     pode não conceder privilégios automáticos em tabelas novas: os grants
--     dele são explícitos, no fim do arquivo.
--
-- Exclusões: os registros têm a coluna `ativo` para desativar. As FKs usam
-- RESTRICT, então excluir um produto/variação/fornecedor que tenha dependentes
-- falha com 23503 em vez de apagar histórico de custo.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.canal as enum ('mercado_livre', 'shopee', 'loja');
create type public.modo_producao as enum ('nativo_fornecedor', 'painel');

-- ---------------------------------------------------------------------------
-- Função de trigger: mantém atualizado_em
-- ---------------------------------------------------------------------------

create function public.tocar_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table public.membros (
  email     text primary key
            check (email = lower(btrim(email)) and email like '_%@_%'),
  nome      text not null check (btrim(nome) <> ''),
  criado_em timestamptz not null default now()
);

comment on table public.membros is
  'E-mails autorizados a usar o painel. Gravado só com SQL manual ou service role.';

create table public.fornecedores (
  id    uuid primary key default gen_random_uuid(),
  nome  text not null check (btrim(nome) <> ''),
  slug  text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  ativo boolean not null default true
);

create table public.produtos (
  id            uuid primary key default gen_random_uuid(),
  estampa       text not null check (btrim(estampa) <> ''),
  peca          text not null check (btrim(peca) <> ''),
  descricao     text,
  ativo         boolean not null default true,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create trigger produtos_atualizado_em
  before update on public.produtos
  for each row execute function public.tocar_atualizado_em();

create table public.variacoes (
  id         uuid primary key default gen_random_uuid(),
  produto_id uuid not null references public.produtos (id) on delete restrict,
  cor        text not null check (btrim(cor) <> ''),
  tamanho    text not null check (btrim(tamanho) <> ''),
  -- Formato ESTAMPA-PECA-COR-TAM, cada segmento [A-Z0-9]+.
  -- Duplicado gera 23505 (constraint variacoes_sku_key), tratado pelo app.
  sku        text not null unique
             check (sku ~ '^[A-Z0-9]+-[A-Z0-9]+-[A-Z0-9]+-[A-Z0-9]+$'),
  ativo      boolean not null default true
);

create index variacoes_produto_id_idx on public.variacoes (produto_id);

-- Histórico: cada mudança de custo é uma linha nova (sem UPDATE pelo cliente).
create table public.custos_fornecedor (
  id            uuid primary key default gen_random_uuid(),
  variacao_id   uuid not null references public.variacoes (id) on delete restrict,
  fornecedor_id uuid not null references public.fornecedores (id) on delete restrict,
  custo         numeric(12, 2) not null check (custo > 0),
  vigente_desde timestamptz not null default now()
);

create index custos_fornecedor_par_idx
  on public.custos_fornecedor (variacao_id, fornecedor_id, vigente_desde desc);
create index custos_fornecedor_fornecedor_id_idx
  on public.custos_fornecedor (fornecedor_id);

create table public.configuracoes (
  chave         text primary key check (chave ~ '^[a-z0-9_]+$'),
  valor         jsonb not null,
  atualizado_em timestamptz not null default now(),
  -- Spec 5.4: na v1 o modo de produção do ML fica travado em nativo_fornecedor.
  -- Para liberar 'painel' no futuro, uma migração remove/troca esta constraint.
  constraint configuracoes_modo_producao_ml_v1 check (
    chave <> 'modo_producao_mercado_livre'
    or valor = '"nativo_fornecedor"'::jsonb
  )
);

create trigger configuracoes_atualizado_em
  before update on public.configuracoes
  for each row execute function public.tocar_atualizado_em();

-- ---------------------------------------------------------------------------
-- is_membro(): o usuário logado (auth.uid()) é membro?
-- NÃO confia no e-mail do JWT: lê auth.users e exige e-mail confirmado,
-- usuário não anônimo e não excluído, cujo e-mail está em membros. Assim,
-- quem fizer signUp com o e-mail de um sócio sem confirmar não vira membro.
-- security definer para ler auth.users e membros sem depender de RLS;
-- search_path vazio e nomes qualificados contra sequestro de função.
-- Sem JWT / sem sub, ou qualquer condição falha: false.
-- ---------------------------------------------------------------------------

create function public.is_membro()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    exists (
      select 1
      from auth.users u
      join public.membros m on lower(m.email) = lower(u.email)
      where u.id = auth.uid()
        and u.email_confirmed_at is not null
        and coalesce(u.is_anonymous, false) = false
        and u.deleted_at is null
    ),
    false
  );
$$;

revoke all on function public.is_membro() from public, anon;
grant execute on function public.is_membro() to authenticated;

revoke all on function public.tocar_atualizado_em() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- View: custo vigente (o mais recente já em vigor) por variação × fornecedor.
-- security_invoker = true: respeita o RLS de custos_fornecedor de quem consulta.
-- Empate em vigente_desde (mesma transação) é desfeito por id, sem ordem garantida.
-- ---------------------------------------------------------------------------

create view public.custo_vigente
with (security_invoker = true)
as
select distinct on (c.variacao_id, c.fornecedor_id)
  c.variacao_id,
  c.fornecedor_id,
  c.custo
from public.custos_fornecedor c
where c.vigente_desde <= now()
order by c.variacao_id, c.fornecedor_id, c.vigente_desde desc, c.id desc;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.membros           enable row level security;
alter table public.fornecedores      enable row level security;
alter table public.produtos          enable row level security;
alter table public.variacoes         enable row level security;
alter table public.custos_fornecedor enable row level security;
alter table public.configuracoes     enable row level security;

-- membros: só leitura, só para membros.
create policy membros_select on public.membros
  for select to authenticated
  using ((select public.is_membro()));

-- fornecedores
create policy fornecedores_select on public.fornecedores
  for select to authenticated using ((select public.is_membro()));
create policy fornecedores_insert on public.fornecedores
  for insert to authenticated with check ((select public.is_membro()));
create policy fornecedores_update on public.fornecedores
  for update to authenticated
  using ((select public.is_membro())) with check ((select public.is_membro()));
create policy fornecedores_delete on public.fornecedores
  for delete to authenticated using ((select public.is_membro()));

-- produtos
create policy produtos_select on public.produtos
  for select to authenticated using ((select public.is_membro()));
create policy produtos_insert on public.produtos
  for insert to authenticated with check ((select public.is_membro()));
create policy produtos_update on public.produtos
  for update to authenticated
  using ((select public.is_membro())) with check ((select public.is_membro()));
create policy produtos_delete on public.produtos
  for delete to authenticated using ((select public.is_membro()));

-- variacoes
create policy variacoes_select on public.variacoes
  for select to authenticated using ((select public.is_membro()));
create policy variacoes_insert on public.variacoes
  for insert to authenticated with check ((select public.is_membro()));
create policy variacoes_update on public.variacoes
  for update to authenticated
  using ((select public.is_membro())) with check ((select public.is_membro()));
create policy variacoes_delete on public.variacoes
  for delete to authenticated using ((select public.is_membro()));

-- custos_fornecedor: histórico. Sem UPDATE (nem política nem privilégio);
-- DELETE fica para corrigir lançamento errado.
create policy custos_fornecedor_select on public.custos_fornecedor
  for select to authenticated using ((select public.is_membro()));
create policy custos_fornecedor_insert on public.custos_fornecedor
  for insert to authenticated with check ((select public.is_membro()));
create policy custos_fornecedor_delete on public.custos_fornecedor
  for delete to authenticated using ((select public.is_membro()));

-- configuracoes
create policy configuracoes_select on public.configuracoes
  for select to authenticated using ((select public.is_membro()));
create policy configuracoes_insert on public.configuracoes
  for insert to authenticated with check ((select public.is_membro()));
create policy configuracoes_update on public.configuracoes
  for update to authenticated
  using ((select public.is_membro())) with check ((select public.is_membro()));
create policy configuracoes_delete on public.configuracoes
  for delete to authenticated using ((select public.is_membro()));

-- ---------------------------------------------------------------------------
-- Privilégios mínimos (o RLS é a segunda barreira, não a única)
-- ---------------------------------------------------------------------------

revoke all on table
  public.membros,
  public.fornecedores,
  public.produtos,
  public.variacoes,
  public.custos_fornecedor,
  public.configuracoes,
  public.custo_vigente
from anon, authenticated;

grant select on table public.membros to authenticated;

grant select, insert, update, delete on table
  public.fornecedores,
  public.produtos,
  public.variacoes,
  public.configuracoes
to authenticated;

grant select, insert, delete on table public.custos_fornecedor to authenticated;

grant select on table public.custo_vigente to authenticated;

grant select, insert, update, delete on table
  public.membros,
  public.fornecedores,
  public.produtos,
  public.variacoes,
  public.custos_fornecedor,
  public.configuracoes
to service_role;

grant select on table public.custo_vigente to service_role;

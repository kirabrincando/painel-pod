-- 0002_pedidos_integracoes.sql: banco das fases 2 a 6 do Painel POD
-- (pedidos, itens, ligação com fornecedor, contas de canal, anúncios,
-- webhooks, importações de CSV, métricas e gastos com anúncios).
--
-- Segurança (mesmas regras da 0001):
--   * RLS ligado em todas as tabelas novas; políticas só para `authenticated`
--     e só quando public.is_membro() é verdadeiro.
--   * `anon` não recebe nada (o Supabase concede ALL por padrão; revogado).
--   * `authenticated` recebe só o necessário. Em `contas_canal` o grant é POR
--     COLUNA: o cliente lê status/vendedor, nunca as colunas de token nem as
--     travas, e não escreve nada (escrita só com a service role, no servidor,
--     depois de exigirMembro()). `select *` como authenticated falha (42501).
--   * `service_role` recebe grants explícitos (tabelas e funções).
--   * Funções: `set search_path = ''`, nomes qualificados, EXECUTE revogado de
--     public/anon (o padrão do Postgres/Supabase concede a todos) e concedido
--     só a quem precisa. gravar_pedido e vincular_item são SECURITY INVOKER:
--     valem os grants e o RLS de quem chama (membro ou service role).
--     reservar_trava/liberar_trava: só service_role.
--
-- Exclusões: FKs com RESTRICT (nada de apagar histórico em cascata). Pedidos
-- não são apagados pelo app (authenticated não tem DELETE em pedidos).
--
-- Formato do JSON de gravar_pedido (dinheiro em reais, até 2 casas; datas ISO):
--   { "canal": "mercado_livre"|"shopee"|"loja", "id_externo": "…",
--     "status": <status_pedido>, "data_venda": "…", "cancelado_em": "…"|null,
--     "devolvido_em": "…"|null, "receita": n, "desconto": n, "taxa_canal": n,
--     "frete_vendedor": n, "taxa_estimada": bool, "frete_estimado": bool,
--     "envio_id_externo": "…"|null, "pack_id": "…"|null,
--     "atualizado_externo_em": "…"|null, "importacao_id": uuid|null,
--     "itens": [ { "chave_item": "…", "chave_externa": "…",
--                  "sku_externo": "…"|null, "anuncio_id_externo": "…"|null,
--                  "titulo": "…", "quantidade": int > 0,
--                  "preco_unitario": n } , … ] }   (n = número >= 0)

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.status_pedido as enum (
  'pendente', 'pago', 'enviado', 'entregue', 'cancelado', 'devolvido',
  'em_reclamacao'
);

create type public.status_fornecedor as enum (
  'aguardando', 'produzindo', 'enviado', 'entregue', 'cancelado'
);

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

-- Conta conectada por canal (uma por canal na v1). Tokens cifrados no app
-- (AES-GCM, chave fora do banco); mesmo assim o cliente nunca os lê.
create table public.contas_canal (
  id                      uuid primary key default gen_random_uuid(),
  canal                   public.canal not null unique,
  vendedor_id             text check (vendedor_id is null or btrim(vendedor_id) <> ''),
  apelido                 text,
  access_token_cifrado    text,
  refresh_token_cifrado   text,
  expira_em               timestamptz,
  status                  text not null default 'desconectada'
                          check (status in ('conectada', 'desconectada', 'reautorizar')),
  ultimo_erro             text,
  ultima_sincronizacao_em timestamptz,
  conectado_em            timestamptz,
  trava_renovacao_ate     timestamptz,
  trava_sincronizacao_ate timestamptz,
  atualizado_em           timestamptz not null default now()
);

comment on table public.contas_canal is
  'Conta do canal (ML). Tokens só no servidor: authenticated lê só colunas não secretas.';

create trigger contas_canal_atualizado_em
  before update on public.contas_canal
  for each row execute function public.tocar_atualizado_em();

-- Anúncio no canal; uma linha por variação do anúncio ('' quando não há).
create table public.anuncios (
  id                  uuid primary key default gen_random_uuid(),
  canal               public.canal not null,
  id_externo          text not null check (btrim(id_externo) <> ''),
  variacao_externa_id text not null default '',
  titulo              text not null default '',
  sku                 text,
  variacao_id         uuid references public.variacoes (id) on delete restrict,
  preco               numeric(12, 2) check (preco is null or preco >= 0),
  categoria_id        text,
  status              text,
  permalink           text,
  atualizado_em       timestamptz not null default now(),
  unique (canal, id_externo, variacao_externa_id)
);

create index anuncios_variacao_id_idx on public.anuncios (variacao_id);

create trigger anuncios_atualizado_em
  before update on public.anuncios
  for each row execute function public.tocar_atualizado_em();

-- Vínculo manual: chave externa do item (SKU normalizado ou
-- item:<id>:<variacao>) -> variação do catálogo.
create table public.vinculos_sku (
  canal         public.canal not null,
  chave_externa text not null check (btrim(chave_externa) <> ''),
  variacao_id   uuid not null references public.variacoes (id) on delete restrict,
  criado_em     timestamptz not null default now(),
  primary key (canal, chave_externa)
);

create index vinculos_sku_variacao_id_idx on public.vinculos_sku (variacao_id);

-- Importação de CSV (Shopee). Antes de pedidos por causa da FK.
create table public.importacoes (
  id                  uuid primary key default gen_random_uuid(),
  canal               public.canal not null,
  nome_arquivo        text not null,
  hash_arquivo        text not null check (btrim(hash_arquivo) <> ''),
  linhas_total        integer not null default 0 check (linhas_total >= 0),
  pedidos_novos       integer not null default 0 check (pedidos_novos >= 0),
  pedidos_atualizados integer not null default 0 check (pedidos_atualizados >= 0),
  linhas_ignoradas    integer not null default 0 check (linhas_ignoradas >= 0),
  mapeamento          jsonb,
  criado_por          text,
  criado_em           timestamptz not null default now()
);

create index importacoes_hash_arquivo_idx on public.importacoes (hash_arquivo);

-- Pedido do canal. Dinheiro em reais (numeric(12,2)), sem dado do comprador.
create table public.pedidos (
  id                    uuid primary key default gen_random_uuid(),
  canal                 public.canal not null,
  id_externo            text not null check (btrim(id_externo) <> ''),
  status                public.status_pedido not null,
  data_venda            timestamptz not null,
  cancelado_em          timestamptz,
  devolvido_em          timestamptz,
  receita               numeric(12, 2) not null default 0 check (receita >= 0),
  desconto              numeric(12, 2) not null default 0 check (desconto >= 0),
  taxa_canal            numeric(12, 2) not null default 0 check (taxa_canal >= 0),
  frete_vendedor        numeric(12, 2) not null default 0 check (frete_vendedor >= 0),
  taxa_estimada         boolean not null default false,
  frete_estimado        boolean not null default false,
  envio_id_externo      text,
  pack_id               text,
  precisa_atualizar     boolean not null default false,
  atualizado_externo_em timestamptz,
  importacao_id         uuid references public.importacoes (id) on delete restrict,
  criado_em             timestamptz not null default now(),
  atualizado_em         timestamptz not null default now(),
  unique (canal, id_externo)
);

create index pedidos_data_venda_idx       on public.pedidos (data_venda);
create index pedidos_cancelado_em_idx     on public.pedidos (cancelado_em);
create index pedidos_envio_id_externo_idx on public.pedidos (envio_id_externo);
create index pedidos_importacao_id_idx    on public.pedidos (importacao_id);

create trigger pedidos_atualizado_em
  before update on public.pedidos
  for each row execute function public.tocar_atualizado_em();

create table public.itens_pedido (
  id                 uuid primary key default gen_random_uuid(),
  pedido_id          uuid not null references public.pedidos (id) on delete restrict,
  chave_item         text not null check (btrim(chave_item) <> ''),
  chave_externa      text not null check (btrim(chave_externa) <> ''),
  sku_externo        text,
  anuncio_id_externo text,
  titulo             text not null default '',
  quantidade         integer not null check (quantidade > 0),
  preco_unitario     numeric(12, 2) not null check (preco_unitario >= 0),
  variacao_id        uuid references public.variacoes (id) on delete restrict,
  unique (pedido_id, chave_item)
);

create index itens_pedido_chave_externa_idx on public.itens_pedido (chave_externa);
create index itens_pedido_variacao_id_idx   on public.itens_pedido (variacao_id);

-- Ligação do pedido com o pedido no fornecedor (Montink). Uma ativa por pedido.
create table public.pedidos_fornecedor (
  id               uuid primary key default gen_random_uuid(),
  pedido_id        uuid not null references public.pedidos (id) on delete restrict,
  fornecedor_id    uuid not null references public.fornecedores (id) on delete restrict,
  id_externo       text unique check (id_externo is null or btrim(id_externo) <> ''),
  status           public.status_fornecedor not null default 'aguardando',
  custo_real       numeric(12, 2) check (custo_real is null or custo_real >= 0),
  frete_fornecedor numeric(12, 2) check (frete_fornecedor is null or frete_fornecedor >= 0),
  produzido_em     timestamptz,
  ativo            boolean not null default true,
  criado_em        timestamptz not null default now(),
  atualizado_em    timestamptz not null default now()
);

create unique index pedidos_fornecedor_um_ativo_idx
  on public.pedidos_fornecedor (pedido_id) where ativo;
create index pedidos_fornecedor_pedido_id_idx
  on public.pedidos_fornecedor (pedido_id);
create index pedidos_fornecedor_fornecedor_id_idx
  on public.pedidos_fornecedor (fornecedor_id);

create trigger pedidos_fornecedor_atualizado_em
  before update on public.pedidos_fornecedor
  for each row execute function public.tocar_atualizado_em();

-- Notificação crua do canal. Sem unique: repetidas não são descartadas.
create table public.eventos_webhook (
  id               uuid primary key default gen_random_uuid(),
  canal            public.canal not null,
  topico           text,
  recurso          text,
  user_id_externo  text,
  application_id   text,
  payload          jsonb not null,
  recebido_em      timestamptz not null default now(),
  processado_em    timestamptz,
  tentativas       integer not null default 0 check (tentativas >= 0),
  erro             text
);

create index eventos_webhook_pendentes_idx
  on public.eventos_webhook (recebido_em) where processado_em is null;

create table public.metricas_diarias (
  dia                date not null,
  canal              public.canal not null,
  anuncio_id_externo text not null check (btrim(anuncio_id_externo) <> ''),
  visitas            integer not null default 0 check (visitas >= 0),
  primary key (dia, canal, anuncio_id_externo)
);

create table public.gastos_anuncios (
  id        uuid primary key default gen_random_uuid(),
  canal     public.canal,
  inicio    date not null,
  fim       date not null,
  valor     numeric(12, 2) not null check (valor > 0),
  descricao text,
  check (fim >= inicio)
);

-- ---------------------------------------------------------------------------
-- gravar_pedido(p jsonb): upsert do pedido normalizado + troca dos itens.
-- SECURITY INVOKER: o membro (via RLS) ou a service role grava.
-- Regras:
--   * valida o JSON (formato no topo); erro 22023 com mensagem sem o payload;
--   * p.atualizado_externo_em mais antigo que o gravado -> ignorado, nada muda
--     (null de qualquer lado não compara: grava);
--   * itens: os chave_item ausentes da lista são apagados; os demais, upsert;
--   * variacao_id: vinculos_sku (canal, chave_externa), senão
--     variacoes.sku = upper(btrim(sku_externo));
--   * precisa_atualizar volta a false.
-- ---------------------------------------------------------------------------

create function public.gravar_pedido(p jsonb)
returns table (pedido_id uuid, novo boolean, ignorado boolean)
language plpgsql
security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_campo       text;
  v_val         jsonb;
  v_num         numeric;
  v_item        jsonb;
  v_chaves      text[] := '{}';
  v_canal       public.canal;
  v_status      public.status_pedido;
  v_id_externo  text;
  v_atualizado  timestamptz;
  v_gravado     timestamptz;
  v_id          uuid;
  v_novo        boolean := false;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'gravar_pedido: o pedido precisa ser um objeto JSON'
      using errcode = '22023';
  end if;

  -- canal e status: só valores dos enums.
  if jsonb_typeof(p -> 'canal') is distinct from 'string'
     or not ((p ->> 'canal') = any (enum_range(null::public.canal)::text[])) then
    raise exception 'gravar_pedido: canal inválido' using errcode = '22023';
  end if;
  v_canal := (p ->> 'canal')::public.canal;

  if jsonb_typeof(p -> 'status') is distinct from 'string'
     or not ((p ->> 'status') = any (enum_range(null::public.status_pedido)::text[])) then
    raise exception 'gravar_pedido: status inválido' using errcode = '22023';
  end if;
  v_status := (p ->> 'status')::public.status_pedido;

  v_id_externo := btrim(coalesce(p ->> 'id_externo', ''));
  if jsonb_typeof(p -> 'id_externo') is distinct from 'string' or v_id_externo = '' then
    raise exception 'gravar_pedido: id_externo obrigatório' using errcode = '22023';
  end if;

  if jsonb_typeof(p -> 'data_venda') is distinct from 'string' then
    raise exception 'gravar_pedido: data_venda obrigatória' using errcode = '22023';
  end if;

  -- Dinheiro: número, >= 0, no máximo 2 casas.
  foreach v_campo in array array['receita', 'desconto', 'taxa_canal', 'frete_vendedor'] loop
    v_val := p -> v_campo;
    if jsonb_typeof(v_val) is distinct from 'number' then
      raise exception 'gravar_pedido: % precisa ser um número', v_campo
        using errcode = '22023';
    end if;
    v_num := v_val::numeric;
    if v_num < 0 or v_num <> round(v_num, 2) or v_num >= 10000000000 then
      raise exception 'gravar_pedido: % inválido (>= 0, até 2 casas)', v_campo
        using errcode = '22023';
    end if;
  end loop;

  foreach v_campo in array array['taxa_estimada', 'frete_estimado'] loop
    if coalesce(jsonb_typeof(p -> v_campo), 'null') not in ('boolean', 'null') then
      raise exception 'gravar_pedido: % precisa ser booleano', v_campo
        using errcode = '22023';
    end if;
  end loop;

  foreach v_campo in array array['cancelado_em', 'devolvido_em', 'atualizado_externo_em',
                                 'envio_id_externo', 'pack_id', 'importacao_id'] loop
    if coalesce(jsonb_typeof(p -> v_campo), 'null') not in ('string', 'null') then
      raise exception 'gravar_pedido: % precisa ser texto ou null', v_campo
        using errcode = '22023';
    end if;
  end loop;

  -- Itens: lista não vazia, cada um válido, chave_item sem repetição.
  if jsonb_typeof(p -> 'itens') is distinct from 'array'
     or jsonb_array_length(p -> 'itens') = 0 then
    raise exception 'gravar_pedido: itens precisa ser uma lista com ao menos 1 item'
      using errcode = '22023';
  end if;

  for v_item in select e from jsonb_array_elements(p -> 'itens') as t (e) loop
    if jsonb_typeof(v_item) <> 'object' then
      raise exception 'gravar_pedido: item precisa ser um objeto' using errcode = '22023';
    end if;
    if jsonb_typeof(v_item -> 'chave_item') is distinct from 'string'
       or btrim(v_item ->> 'chave_item') = '' then
      raise exception 'gravar_pedido: item sem chave_item' using errcode = '22023';
    end if;
    if (v_item ->> 'chave_item') = any (v_chaves) then
      raise exception 'gravar_pedido: chave_item repetida no pedido' using errcode = '22023';
    end if;
    v_chaves := v_chaves || (v_item ->> 'chave_item');
    if jsonb_typeof(v_item -> 'chave_externa') is distinct from 'string'
       or btrim(v_item ->> 'chave_externa') = '' then
      raise exception 'gravar_pedido: item sem chave_externa' using errcode = '22023';
    end if;
    if jsonb_typeof(v_item -> 'quantidade') is distinct from 'number' then
      raise exception 'gravar_pedido: quantidade precisa ser inteiro maior que zero'
        using errcode = '22023';
    end if;
    v_num := (v_item -> 'quantidade')::numeric;
    if v_num <> trunc(v_num) or v_num <= 0 or v_num > 2147483647 then
      raise exception 'gravar_pedido: quantidade precisa ser inteiro maior que zero'
        using errcode = '22023';
    end if;
    if jsonb_typeof(v_item -> 'preco_unitario') is distinct from 'number' then
      raise exception 'gravar_pedido: preco_unitario precisa ser um número'
        using errcode = '22023';
    end if;
    v_num := (v_item -> 'preco_unitario')::numeric;
    if v_num < 0 or v_num <> round(v_num, 2) or v_num >= 10000000000 then
      raise exception 'gravar_pedido: preco_unitario inválido (>= 0, até 2 casas)'
        using errcode = '22023';
    end if;
    foreach v_campo in array array['sku_externo', 'anuncio_id_externo', 'titulo'] loop
      if coalesce(jsonb_typeof(v_item -> v_campo), 'null') not in ('string', 'null') then
        raise exception 'gravar_pedido: % do item precisa ser texto ou null', v_campo
          using errcode = '22023';
      end if;
    end loop;
  end loop;

  v_atualizado := (p ->> 'atualizado_externo_em')::timestamptz;

  -- Upsert. "do nothing" + select for update: em corrida, quem perde espera
  -- o vencedor e cai no ramo de atualização.
  insert into public.pedidos as pe (
    canal, id_externo, status, data_venda, cancelado_em, devolvido_em,
    receita, desconto, taxa_canal, frete_vendedor, taxa_estimada,
    frete_estimado, envio_id_externo, pack_id, precisa_atualizar,
    atualizado_externo_em, importacao_id
  ) values (
    v_canal, v_id_externo, v_status, (p ->> 'data_venda')::timestamptz,
    (p ->> 'cancelado_em')::timestamptz, (p ->> 'devolvido_em')::timestamptz,
    (p -> 'receita')::numeric, (p -> 'desconto')::numeric,
    (p -> 'taxa_canal')::numeric, (p -> 'frete_vendedor')::numeric,
    coalesce((p ->> 'taxa_estimada')::boolean, false),
    coalesce((p ->> 'frete_estimado')::boolean, false),
    p ->> 'envio_id_externo', p ->> 'pack_id', false,
    v_atualizado, (p ->> 'importacao_id')::uuid
  )
  on conflict (canal, id_externo) do nothing
  returning pe.id into v_id;

  if v_id is not null then
    v_novo := true;
  else
    select pe.id, pe.atualizado_externo_em
      into v_id, v_gravado
      from public.pedidos pe
     where pe.canal = v_canal and pe.id_externo = v_id_externo
       for update;

    if v_id is null then
      -- Existe, mas o RLS de quem chama não deixa ver.
      raise exception 'gravar_pedido: sem permissão para este pedido'
        using errcode = '42501';
    end if;

    if v_atualizado is not null and v_gravado is not null
       and v_atualizado < v_gravado then
      return query select v_id, false, true;
      return;
    end if;

    update public.pedidos pe set
      status                = v_status,
      data_venda            = (p ->> 'data_venda')::timestamptz,
      cancelado_em          = (p ->> 'cancelado_em')::timestamptz,
      devolvido_em          = (p ->> 'devolvido_em')::timestamptz,
      receita               = (p -> 'receita')::numeric,
      desconto              = (p -> 'desconto')::numeric,
      taxa_canal            = (p -> 'taxa_canal')::numeric,
      frete_vendedor        = (p -> 'frete_vendedor')::numeric,
      taxa_estimada         = coalesce((p ->> 'taxa_estimada')::boolean, false),
      frete_estimado        = coalesce((p ->> 'frete_estimado')::boolean, false),
      envio_id_externo      = p ->> 'envio_id_externo',
      pack_id               = p ->> 'pack_id',
      precisa_atualizar     = false,
      atualizado_externo_em = coalesce(v_atualizado, pe.atualizado_externo_em),
      importacao_id         = coalesce((p ->> 'importacao_id')::uuid, pe.importacao_id)
    where pe.id = v_id;
  end if;

  -- Itens: apaga os que sumiram da lista, upsert dos recebidos.
  delete from public.itens_pedido ip
   where ip.pedido_id = v_id
     and not (ip.chave_item = any (v_chaves));

  insert into public.itens_pedido as ip (
    pedido_id, chave_item, chave_externa, sku_externo, anuncio_id_externo,
    titulo, quantidade, preco_unitario, variacao_id
  )
  select
    v_id,
    e ->> 'chave_item',
    e ->> 'chave_externa',
    e ->> 'sku_externo',
    e ->> 'anuncio_id_externo',
    coalesce(e ->> 'titulo', ''),
    (e -> 'quantidade')::numeric::integer,
    (e -> 'preco_unitario')::numeric,
    coalesce(
      (select vs.variacao_id
         from public.vinculos_sku vs
        where vs.canal = v_canal and vs.chave_externa = e ->> 'chave_externa'),
      (select va.id
         from public.variacoes va
        where va.sku = upper(btrim(e ->> 'sku_externo')))
    )
  from jsonb_array_elements(p -> 'itens') as t (e)
  on conflict (pedido_id, chave_item) do update set
    chave_externa      = excluded.chave_externa,
    sku_externo        = excluded.sku_externo,
    anuncio_id_externo = excluded.anuncio_id_externo,
    titulo             = excluded.titulo,
    quantidade         = excluded.quantidade,
    preco_unitario     = excluded.preco_unitario,
    variacao_id        = excluded.variacao_id;

  return query select v_id, v_novo, false;
end;
$$;

-- ---------------------------------------------------------------------------
-- vincular_item: grava o vínculo e preenche variacao_id de todos os itens do
-- canal com essa chave. Devolve quantos itens foram atualizados.
-- ---------------------------------------------------------------------------

create function public.vincular_item(p_canal public.canal, p_chave text, p_variacao uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_qtd integer;
begin
  if p_canal is null or p_variacao is null
     or p_chave is null or btrim(p_chave) = '' then
    raise exception 'vincular_item: canal, chave e variação são obrigatórios'
      using errcode = '22023';
  end if;

  insert into public.vinculos_sku as vs (canal, chave_externa, variacao_id)
  values (p_canal, p_chave, p_variacao)
  on conflict (canal, chave_externa) do update
    set variacao_id = excluded.variacao_id;

  update public.itens_pedido ip
     set variacao_id = p_variacao
    from public.pedidos pe
   where pe.id = ip.pedido_id
     and pe.canal = p_canal
     and ip.chave_externa = p_chave;

  get diagnostics v_qtd = row_count;
  return v_qtd;
end;
$$;

-- ---------------------------------------------------------------------------
-- Travas por "lease" (decisão 7 do plano): UPDATE condicional com validade.
-- Só service_role. p_tipo in ('renovacao','sincronizacao'); 1 a 300 s.
-- ---------------------------------------------------------------------------

create function public.reservar_trava(p_conta uuid, p_tipo text, p_segundos integer)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ate timestamptz;
begin
  if p_tipo is null or p_tipo not in ('renovacao', 'sincronizacao') then
    raise exception 'reservar_trava: tipo inválido' using errcode = '22023';
  end if;
  if p_segundos is null or p_segundos < 1 or p_segundos > 300 then
    raise exception 'reservar_trava: segundos entre 1 e 300' using errcode = '22023';
  end if;

  v_ate := clock_timestamp() + make_interval(secs => p_segundos);

  if p_tipo = 'renovacao' then
    update public.contas_canal c
       set trava_renovacao_ate = v_ate
     where c.id = p_conta
       and (c.trava_renovacao_ate is null or c.trava_renovacao_ate <= clock_timestamp());
  else
    update public.contas_canal c
       set trava_sincronizacao_ate = v_ate
     where c.id = p_conta
       and (c.trava_sincronizacao_ate is null or c.trava_sincronizacao_ate <= clock_timestamp());
  end if;

  return found;
end;
$$;

create function public.liberar_trava(p_conta uuid, p_tipo text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_tipo is null or p_tipo not in ('renovacao', 'sincronizacao') then
    raise exception 'liberar_trava: tipo inválido' using errcode = '22023';
  end if;

  if p_tipo = 'renovacao' then
    update public.contas_canal c set trava_renovacao_ate = null where c.id = p_conta;
  else
    update public.contas_canal c set trava_sincronizacao_ate = null where c.id = p_conta;
  end if;
end;
$$;

revoke all on function public.gravar_pedido(jsonb) from public, anon, authenticated;
revoke all on function public.vincular_item(public.canal, text, uuid) from public, anon, authenticated;
revoke all on function public.reservar_trava(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.liberar_trava(uuid, text) from public, anon, authenticated;

grant execute on function public.gravar_pedido(jsonb) to authenticated, service_role;
grant execute on function public.vincular_item(public.canal, text, uuid) to authenticated, service_role;
grant execute on function public.reservar_trava(uuid, text, integer) to service_role;
grant execute on function public.liberar_trava(uuid, text) to service_role;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.contas_canal       enable row level security;
alter table public.anuncios           enable row level security;
alter table public.vinculos_sku       enable row level security;
alter table public.importacoes        enable row level security;
alter table public.pedidos            enable row level security;
alter table public.itens_pedido       enable row level security;
alter table public.pedidos_fornecedor enable row level security;
alter table public.eventos_webhook    enable row level security;
alter table public.metricas_diarias   enable row level security;
alter table public.gastos_anuncios    enable row level security;

-- Só leitura pelo cliente (escrita pela service role).
create policy contas_canal_select on public.contas_canal
  for select to authenticated using ((select public.is_membro()));
create policy anuncios_select on public.anuncios
  for select to authenticated using ((select public.is_membro()));
create policy eventos_webhook_select on public.eventos_webhook
  for select to authenticated using ((select public.is_membro()));
create policy metricas_diarias_select on public.metricas_diarias
  for select to authenticated using ((select public.is_membro()));

-- vinculos_sku: CRUD do membro (vincular_item faz upsert).
create policy vinculos_sku_select on public.vinculos_sku
  for select to authenticated using ((select public.is_membro()));
create policy vinculos_sku_insert on public.vinculos_sku
  for insert to authenticated with check ((select public.is_membro()));
create policy vinculos_sku_update on public.vinculos_sku
  for update to authenticated
  using ((select public.is_membro())) with check ((select public.is_membro()));
create policy vinculos_sku_delete on public.vinculos_sku
  for delete to authenticated using ((select public.is_membro()));

-- importacoes: o membro registra e lê (sem alterar o histórico).
create policy importacoes_select on public.importacoes
  for select to authenticated using ((select public.is_membro()));
create policy importacoes_insert on public.importacoes
  for insert to authenticated with check ((select public.is_membro()));

-- pedidos: gravados por gravar_pedido (invoker). Sem DELETE.
create policy pedidos_select on public.pedidos
  for select to authenticated using ((select public.is_membro()));
create policy pedidos_insert on public.pedidos
  for insert to authenticated with check ((select public.is_membro()));
create policy pedidos_update on public.pedidos
  for update to authenticated
  using ((select public.is_membro())) with check ((select public.is_membro()));

-- itens_pedido: gravar_pedido apaga os itens que sumiram.
create policy itens_pedido_select on public.itens_pedido
  for select to authenticated using ((select public.is_membro()));
create policy itens_pedido_insert on public.itens_pedido
  for insert to authenticated with check ((select public.is_membro()));
create policy itens_pedido_update on public.itens_pedido
  for update to authenticated
  using ((select public.is_membro())) with check ((select public.is_membro()));
create policy itens_pedido_delete on public.itens_pedido
  for delete to authenticated using ((select public.is_membro()));

-- pedidos_fornecedor: ligação manual. Sem DELETE (desativa com ativo=false).
create policy pedidos_fornecedor_select on public.pedidos_fornecedor
  for select to authenticated using ((select public.is_membro()));
create policy pedidos_fornecedor_insert on public.pedidos_fornecedor
  for insert to authenticated with check ((select public.is_membro()));
create policy pedidos_fornecedor_update on public.pedidos_fornecedor
  for update to authenticated
  using ((select public.is_membro())) with check ((select public.is_membro()));

-- gastos_anuncios: lançamento manual.
create policy gastos_anuncios_select on public.gastos_anuncios
  for select to authenticated using ((select public.is_membro()));
create policy gastos_anuncios_insert on public.gastos_anuncios
  for insert to authenticated with check ((select public.is_membro()));
create policy gastos_anuncios_update on public.gastos_anuncios
  for update to authenticated
  using ((select public.is_membro())) with check ((select public.is_membro()));
create policy gastos_anuncios_delete on public.gastos_anuncios
  for delete to authenticated using ((select public.is_membro()));

-- ---------------------------------------------------------------------------
-- Privilégios mínimos (o RLS é a segunda barreira, não a única)
-- ---------------------------------------------------------------------------

revoke all on table
  public.contas_canal,
  public.anuncios,
  public.vinculos_sku,
  public.importacoes,
  public.pedidos,
  public.itens_pedido,
  public.pedidos_fornecedor,
  public.eventos_webhook,
  public.metricas_diarias,
  public.gastos_anuncios
from anon, authenticated;

-- contas_canal: só estas colunas (nada de token nem trava).
grant select (id, canal, vendedor_id, apelido, status, ultimo_erro,
              ultima_sincronizacao_em, conectado_em, expira_em)
  on table public.contas_canal to authenticated;

grant select on table
  public.anuncios,
  public.eventos_webhook,
  public.metricas_diarias
to authenticated;

grant select, insert on table public.importacoes to authenticated;
grant select, insert, update on table public.pedidos, public.pedidos_fornecedor to authenticated;
grant select, insert, update, delete on table
  public.vinculos_sku,
  public.itens_pedido,
  public.gastos_anuncios
to authenticated;

grant select, insert, update, delete on table
  public.contas_canal,
  public.anuncios,
  public.vinculos_sku,
  public.importacoes,
  public.pedidos,
  public.itens_pedido,
  public.pedidos_fornecedor,
  public.eventos_webhook,
  public.metricas_diarias,
  public.gastos_anuncios
to service_role;

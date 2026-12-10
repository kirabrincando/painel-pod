-- seed.sql: dados iniciais. Idempotente: pode rodar várias vezes sem
-- sobrescrever o que o usuário já mudou (on conflict do nothing).
-- Roda como postgres/service role (ignora RLS).

insert into public.fornecedores (nome, slug)
values ('Montink', 'montink')
on conflict (slug) do nothing;

insert into public.configuracoes (chave, valor)
values
  ('imposto_percentual',          '0'::jsonb),
  ('custo_fixo_mensal',           '0'::jsonb),
  ('modo_producao_mercado_livre', '"nativo_fornecedor"'::jsonb),
  ('aliquotas_shopee',            '{"comissao": 0, "servico": 0, "transacao": 0}'::jsonb),
  ('metas',                       '{}'::jsonb),
  ('horas_alerta_sem_fornecedor', '48'::jsonb),
  ('dias_alerta_producao',        '5'::jsonb)
on conflict (chave) do nothing;

-- Membros: NÃO ficam no repositório. O usuário roda à mão, no SQL Editor do
-- Supabase, trocando os e-mails fictícios pelos reais (em minúsculas):
--
--   insert into public.membros (email, nome)
--   values
--     (lower('socio1@exemplo.com'), 'Sócio 1'),
--     (lower('socio2@exemplo.com'), 'Sócio 2')
--   on conflict (email) do nothing;

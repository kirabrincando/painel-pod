# Painel POD: planejamento das melhorias

**Objetivo:** o painel passar de cadastro de produtos para um lugar que mostra **quanto vocês lucraram**.

Este é o resumo em etapas. Os detalhes técnicos (arquivos, funções e testes) estão em [`superpowers/plans/2026-12-10-fases-2-a-6.md`](superpowers/plans/2026-12-10-fases-2-a-6.md).

## Como está hoje

| Parte | Situação |
|---|---|
| Login dos dois sócios | Pronto |
| Produtos, variações e custos | Pronto |
| Configurações (imposto, custo fixo, taxas, metas) | Pronto |
| Banco para pedidos e integrações (`0002_pedidos_integracoes.sql`) | Aplicado e conferido no Supabase (10/12) |
| Visão geral, Vendas, Fornecedores, Importar | Telas vazias |

## Andamento (atualizado em 10/12)

| Etapa | Situação |
|---|---|
| 0 Preparação | Feita |
| 1 Cálculo de lucro | **Pronta** (revisada, no GitHub) |
| 2 Importar CSV da Shopee | **Pronta** (falta testar com um arquivo real da Shopee) |
| 3 e 4 Vendas e Visão geral | **Prontas** (revisadas; falta testar com vendas reais) |
| 5, 6, 7 | Ainda não começadas |

O código está no branch `fase-1-base` (PR #1), não no `main`.

## Resumo das etapas

| # | Etapa | O que vocês ganham | Tamanho | Depende de |
|---|---|---|---|---|
| 0 | Preparação | Base segura para trabalhar | Pequeno | - |
| 1 | Cálculo de lucro | A conta certa de cada pedido | Médio | 0 |
| 2 | Importar CSV da Shopee | Vendas reais dentro do painel | Médio | 1 |
| 3 | Tela de Vendas | Lucro pedido por pedido | Médio | 2 |
| 4 | Visão geral | Resultado do mês, gráfico e metas | Médio | 3 |
| 5 | Melhorias nos produtos | Lista menor, foto e calculadora de preço | Pequeno | 0 |
| 6 | Mercado Livre automático | Pedidos chegam sozinhos | Grande | 4 |
| 7 | Fornecedores (Montink) | Aviso de pedido parado ou atrasado | Médio | 3 |

Ao fim da **etapa 4** o painel já serve para o dia a dia. A etapa 5 pode ser feita a qualquer momento.

---

## Etapa 0: Preparação

- [ ] Criar uma branch separada a partir de `fase-1-base`.
- [ ] Rodar `npm install`, `npm test`, `npm run lint` e `npm run build` e confirmar que tudo passa.
- [x] Conferir no Supabase se a migração `0002` já foi aplicada; se não, aplicar. *(feito em 10/12)*
- [ ] Atualizar o README com o passo da migração `0002`.

**Pronto quando:** testes passando e banco com as tabelas de pedidos.

## Etapa 1: Cálculo de lucro

Fórmula: `lucro = venda − taxa do canal − frete pago por vocês − custo de produção − imposto`

- [ ] Definir um formato único de pedido, igual para Shopee e Mercado Livre.
- [ ] Calcular o lucro usando o custo que valia **na data da venda**.
- [ ] Tratar cancelamento e devolução: se já tinha sido produzido, conta como prejuízo no mês do cancelamento.
- [ ] Pedido sem custo cadastrado fica de fora do lucro e aparece avisado.
- [ ] Escrever testes com valores conferidos à mão.

**Pronto quando:** um pedido de R$ 100, com taxa de R$ 14, frete de R$ 20, custo de R$ 35 e imposto de 6%, dá lucro de **R$ 25**.

## Etapa 2: Importar CSV da Shopee

- [ ] Enviar o arquivo e o painel sugerir o que é cada coluna (dá para ajustar).
- [ ] Mostrar uma prévia antes de gravar: pedidos novos, alterados e com erro.
- [ ] Importar o mesmo arquivo duas vezes não duplica nada.
- [ ] Se o arquivo não trouxer as taxas, estimar pelas Configurações e marcar como "estimado".
- [ ] Passo a passo na tela de como exportar no site da Shopee.

**Precisa de vocês:** um arquivo de pedidos real exportado da Shopee.

**Pronto quando:** o arquivo real entra sem erro e os totais batem com a Shopee.

## Etapa 3: Tela de Vendas

- [ ] Lista de pedidos com filtro por canal, status e período.
- [ ] Ao abrir um pedido, mostrar a conta do lucro linha por linha.
- [ ] Fila "itens sem vínculo": ligar o produto vendido ao produto cadastrado (uma vez só por SKU).
- [ ] Selos de "estimado" e "falta custo".
- [ ] Funcionar bem no celular.

**Pronto quando:** dá para clicar em qualquer venda e entender de onde saiu o lucro.

## Etapa 4: Visão geral

- [ ] Cartões: faturamento, lucro, margem, pedidos e ticket médio, comparados com o período anterior.
- [ ] Gráfico por dia, separado por canal.
- [ ] Resultado do mês, descontando custo fixo e gastos com anúncios.
- [ ] Barra de progresso das metas.
- [ ] Avisos em frases simples, por exemplo "3 pedidos sem custo cadastrado".

**Pronto quando:** abrindo o painel, vocês sabem em 5 segundos se o mês está dando lucro.

## Etapa 5: Melhorias nos produtos

- [ ] Lista recolhida: um cartão por produto, que abre mostrando cores e tamanhos.
- [ ] Foto da estampa em cada produto (precisa de uma coluna nova no banco e do armazenamento do Supabase).
- [ ] Calculadora de preço: informar a margem desejada e ver por quanto vender em cada canal.

**Pronto quando:** achar um produto e saber o preço mínimo dele leva poucos cliques.

## Etapa 6: Mercado Livre automático

- [ ] Botão "Conectar Mercado Livre", com as chaves de acesso guardadas cifradas.
- [ ] Receber os avisos de pedido novo e alterado.
- [ ] Botão "Atualizar agora" e uma atualização automática diária.
- [ ] Trazer taxas, frete e anúncios.
- [ ] O painel **só lê** do Mercado Livre: não altera anúncio nem preço.

**Precisa de vocês:** criar um app no site de desenvolvedores do Mercado Livre e o painel publicado na internet.

**Atenção:** alguns detalhes da documentação do Mercado Livre não foram confirmados (como a comissão vem calculada). Conferir os valores na primeira venda real.

**Pronto quando:** uma venda nova aparece no painel sem ninguém importar nada.

## Etapa 7: Fornecedores (Montink)

- [ ] Ligar cada venda ao pedido feito na Montink, com status e custo real (preenchido à mão).
- [ ] Avisar pedido sem produção há mais de 48 horas.
- [ ] Avisar pedido em produção há mais de 5 dias.
- [ ] Cadastrar um segundo fornecedor e comparar custos.

A ligação automática com a Montink depende de eles fornecerem a documentação da API.

**Pronto quando:** nenhum pedido fica esquecido sem produzir.

---

## Regras para todas as etapas

- Testar com `npm test`, `npm run lint` e `npm run build` antes de dar a etapa como pronta.
- Nunca apagar dados existentes no banco.
- Nenhuma senha ou chave dentro do repositório.
- Não guardar dados pessoais de compradores (nome, endereço, CPF).
- Mostrar ao usuário antes de enviar para o GitHub.
- Antes de publicar: conferir se o uso comercial é permitido no plano grátis da Vercel.

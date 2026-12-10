# Print on demand nos Estados Unidos, com automação: planejamento

Data: 10/12/2026. Documento interno dos sócios. A versão bonita, com gráficos e desenhos, é o PDF ao lado (`pod-estados-unidos.pdf`); a fonte dele está em `fonte/pod-estados-unidos.html`.

> Não é aconselhamento jurídico nem contábil. Tudo marcado como **[estimativa]** ou **[não confirmado]** precisa ser conferido na fonte oficial. Converse com um contador antes da primeira venda.

## Resumo em 1 minuto

- **R$ 0 de mensalidade** para testar: fornecedor, integração e API grátis.
- **US$ 8 a 10 de sobra** por camiseta de US$ 24,99 no Etsy, antes do imposto no Brasil **[estimativa]**.
- **90 dias de teste**, com metas, antes de abrir CNPJ ou gastar com anúncio.
- **Recomendação:** Etsy + Printify (grátis, fábrica nos EUA, integração pronta, API aberta). O pedido vai sozinho do Etsy para a gráfica; o nosso painel lê pedidos e custos pela API e mostra o lucro em reais. Printful e Gelato ficam como segunda opção.
- **Cuidados:** só arte própria, margem apertada com anúncio pago, atendimento em inglês, carnê-leão.

## 1. Como funciona

Print on demand é vender sem estoque: o cliente compra, a gráfica imprime e envia. Para os EUA, o fornecedor precisa ter produção nos EUA.

Caminho do pedido: **Cliente → Etsy/loja → Fornecedor (imprime e envia) → Entrega**, tudo automático; o rastreio volta para a loja; o **painel** lê pedidos, custos e rastreio.

- **API**: porta para dois sistemas conversarem; o painel pergunta "quais pedidos chegaram e quanto custaram?".
- **Webhook**: o fornecedor avisa o painel quando algo muda.
- **Prazos [estimativa]**: produção 2 a 5 dias úteis + transporte 3 a 7 dias = 5 a 12 dias.

## 2. Os melhores fornecedores (todos com conta grátis)

| Fornecedor | Plano grátis | API para o painel | Integração pronta | Produz nos EUA | Destaque |
|---|---|---|---|---|---|
| Printify | Sim | Sim, com webhooks | Etsy, Shopify, TikTok Shop, eBay, Woo | Sim (rede) | Mais barato; você escolhe a gráfica |
| Printful | Sim | Sim, com webhooks | Etsy, Shopify, TikTok Shop, Amazon, eBay | Sim (própria) | Qualidade constante; mais caro |
| Gelato | Sim | Sim, webhooks e sandbox | Etsy, Shopify, TikTok Shop, Woo | Sim (rede) | Produz perto do cliente em 30+ países |
| Gooten | Sem mensalidade* | Sim (exige programar) | Etsy, Shopify, TikTok Shop, Woo | Sim (rede) | Casa, caneca, presentes |
| SPOD (Spreadshirt) | Sim | Sim, API grátis | Shopify, Etsy (via app), Woo | Sim | Produção rápida; catálogo menor |
| CustomCat | Lite grátis | Sim (precisa de dev) | Shopify, Etsy, Woo | Sim | Camiseta US$ 9,58 no Lite; US$ 6,90 no PRO (US$ 30/mês) |
| Prodigi | Sim | Sim, API aberta | Shopify, Etsy, Woo | Não confirmado p/ roupa | Forte em quadros e pôsteres |

\* Fontes divergem sobre o plano grátis da Gooten.

**Brasileiros:** Montink (sem API pública documentada; só Brasil) e Dimona (tem chave de API usada por integradores; sem produção nos EUA encontrada). Servem para o Brasil, não para os EUA.

**Ranking para nós:** 1º **Printify** (mais barato, API aberta, integração Etsy grátis; qualidade varia por gráfica: peçam amostra). 2º **Printful** (fábricas próprias, qualidade). 3º **Gelato** (alcance global). Menções: Gooten, SPOD, CustomCat (barato só com volume), Prodigi (quadros). Dá para usar dois fornecedores ao mesmo tempo; o painel junta tudo.

## 3. Quanto sobra por peça (exemplo: US$ 24,99 no Etsy, frete grátis ao cliente)

Com Printify: preço 24,99 − taxas Etsy 3,74 − camiseta 6,66 − frete 3,99 = **US$ 10,60 (≈ R$ 58 a R$ 5,50/US$)** **[estimativa]**.

Taxas Etsy **[estimativa]**: anúncio US$ 0,20 + comissão 6,5% + pagamento ~4% + US$ 0,30 + conversão ~2,5%.

Sobra na mesma venda: Printify 10,60 · Gelato 8,01 · Printful 7,65 · CustomCat ~7,20 **[estimativas]**.

Onde a margem some: Etsy Ads (US$ 3 a 8 por venda), devoluções por arrependimento, peças premium.

## 4. Onde vender

| Canal | Brasileiro pessoa física? | Custos | Para nós |
|---|---|---|---|
| Etsy | Sim (verificação de identidade) | US$ 0,20/anúncio; 6,5%; taxa de pagamento [confirmar] | Começar aqui |
| Amazon Merch on Demand | Não confirmado; exige aprovação | Sem custo | Pedir cadastro em paralelo |
| Shopify | Sim | ~US$ 29 a 39/mês + anúncios | Depois |
| TikTok Shop EUA | Provavelmente não (PF) | Comissões; depósito citado | Não agora |
| eBay | Sim, pouco usado para POD | Taxa por venda | Opcional |

Etsy primeiro: tráfego pronto, recolhe o sales tax, integração grátis. Regras: arte própria, informar o parceiro de produção, nada de marcas. Nicho = gostamos × tem busca × pouca briga; comecem com 1 nicho e 10 a 20 estampas.

## 5. Dinheiro, impostos e regras

- Dinheiro: venda em US$ → Etsy Payments (desconta taxas) → conta no Brasil (reais [confirmar] ou Wise).
- Fornecedor cobra no cartão internacional na hora (IOF e spread); o Etsy paga depois: tenham um caixa pequeno.
- Imposto no Brasil: carnê-leão mês a mês (PTAX); depois, CNPJ com o contador.
- Sales tax dos EUA: recolhido pelo Etsy.
- IOF para PF: 0% ou 0,38% **[não confirmado]**; planejem com 0,38% + spread.
- Direitos autorais: nada de personagens, logos, times, frases de marca; consultem o USPTO.
- LLC nos EUA: ainda não (US$ 100 a 800+ por ano [estimativa] e obrigações nos dois países).

## 6. Três opções de implementação

- **A · Etsy + Printify, painel só lendo (recomendada).** Loja Etsy → Printify grátis → conectar → 10 a 20 produtos → token de leitura no painel. Automático: pedido, produção, rastreio. Custo ~US$ 4. Risco: concorrência.
- **B · Shopify + Printful ou Gelato.** Marca e dados próprios. US$ 29 a 39/mês + anúncios; sales tax fica conosco. Depois de achar o produto que vende.
- **C · Multicanal com o painel escolhendo o fornecedor.** Etsy + Amazon Merch + loja, 2 a 3 fornecedores, painel roteia. Grátis em ferramentas, muita programação, risco de pedido errado. Só com centenas de pedidos/mês.

| Opção | Custo mensal | Esforço técnico | 1ª venda | Potencial |
|---|---|---|---|---|
| A | ~US$ 0 | Baixo | 1 a 4 semanas | Médio |
| B | US$ 29+ e anúncios | Médio | 1 a 3 meses | Alto (marca) |
| C | ~US$ 0 em ferramentas | Alto | Depende de A/B | Alto (escala) |

## 7. Como entra no nosso painel

- **Conexões:** token de leitura do Printify (ou Printful/Gelato) nas Configurações; webhook de pedido enviado; Etsy opcional (exige aprovar um app); cotação PTAX do Banco Central (API pública e grátis).
- **Telas:** canal "EUA" em Vendas com moeda US$; lucro por pedido em US$ e R$ (câmbio guardado); alerta de pedido parado; ranking de estampas EUA vs. Brasil.
- **Encaixe:** o banco já tem canais, pedidos, itens, custos e webhooks; faltam moeda, valores em US$ e câmbio. Etapa nova **depois** das fases 2 a 6.
- **Segurança:** o painel só lê; criar pedido, mudar preço ou cancelar continua manual.

## 8. Plano em fases

| Fase | O que fazer | Custo | Meta para seguir |
|---|---|---|---|
| 0 · Preparar (sem. 1–2) | Contador; titular; Wise; contas Printify e Etsy; 1 nicho; 10–20 estampas; USPTO | US$ 0 | 20 estampas aprovadas |
| 1 · Lançar (mês 1) | 20 anúncios; amostras; fotos e tags; planilha | ~US$ 4 + amostras | Primeira venda |
| 2 · Validar (meses 2–3) | +20–40 estampas; preço; moletom/caneca; painel lendo a API | ~US$ 10 | 30+ vendas/mês e lucro positivo |
| 3 · Formalizar (mês 4+) | CNPJ; plano pago se compensar; Etsy Ads pequeno | conforme CNPJ | Lucro cobre impostos e tempo |
| Depois | Opção B ou C | a decidir | — |

Quando parar: 90 dias e 60+ estampas sem venda recorrente; mudar de nicho uma vez antes de desistir.

**Checklist:** contador · titular · Wise · nicho · estampas · USPTO · Amazon Merch · Printify + gráfica bem avaliada · custos reais · loja Etsy conectada · parceiro de produção nos anúncios · amostras · painel (fases 2–6, token de leitura, canal EUA, PTAX, webhook, lucro US$/R$) · acompanhamento semanal (visitas, vendas, lucro, atrasos, mensagens em 24 h). Contas, senhas, tokens e pagamentos: sempre os sócios.

## 9. Riscos e o que não foi confirmado

Riscos: saturação, conta suspensa (marca registrada), qualidade, inglês e fuso, câmbio, margem.

Não confirmado em fonte oficial: taxas oficiais do Etsy; Etsy pagando em reais para PF; IOF para PF; Payoneer/Stripe para PF brasileira; TikTok Shop EUA para PF; plano grátis da Gooten; roupa da Prodigi nos EUA; preços exatos.

## Fontes (acessadas em 10/12/2026)

1. Printify: https://printify.com/printify-vs-gelato · https://developers.printify.com/ · https://printify.com/etsy/
2. Printful: https://www.printful.com/printful-vs-gelato · https://developers.printful.com/
3. Gelato: https://developers.gelato.com/docs/webhooks · https://www.gelato.com/order-flow
4. Gooten: https://www.gooten.com/integrations/ · https://gooten.com/print-on-demand/gooten-api/
5. SPOD: https://www.spod.com/integrations/api · https://apps.shopify.com/spreadconnect
6. CustomCat: https://help.customcat.com/customcat-plan-comparison-overview
7. Prodigi: https://prodigi.com/print-api · https://www.prodigi.com/faq/integrations
8. Dimona via Order Desk: https://help.orderdesk.com/article/908-dimona-integration
9. Comparativos de custo: https://www.makingsenseofcents.com/2026/06/gelato-vs-printify-vs-printful.html · https://www.podbase.com/blogs/printify-vs-gelato
10. Etsy: https://www.etsy.com/legal/fees (não abriu) · https://help.etsy.com/hc/articles/360000343968 · https://globalfeecalculator.com/etsy-fee-brazil/
11. Amazon Merch: https://merchinformer.com/?p=2058 · TikTok Shop: https://www.mds.co/blog/tiktok-shop-seller-requirements
12. Shopify: https://shopify.com/pricing · https://www.nerdwallet.com/article/small-business/shopify-pricing
13. Wise: https://wise.com/br/receive-money/ · IOF: https://www.contabilidadezen.com.br/blog/pj-recebe-exterior-tributacao-cambio-2026/ · carnê-leão: https://www.freelasemcrise.com.br/guias/imposto-trabalho-remoto-exterior
14. Regras POD no Etsy: https://listybox.com/blog/etsy-print-on-demand-rules-policies-disclosure-2026/ · saturação: https://merchize.com/is-print-on-demand-oversaturated/

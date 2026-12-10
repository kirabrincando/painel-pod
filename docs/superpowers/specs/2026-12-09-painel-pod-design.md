# Painel POD: desenho

Data: 2026-12-09
Status: aprovado pelo usuário em 2026-12-09

## 1. Intenção e o porquê

Duas pessoas (o dono do repositório e o sócio Pkthegoat7) estão começando um negócio de print on demand de roupas e acessórios. Vão vender no **Mercado Livre** e na **Shopee** e, no futuro, numa **loja própria**. A produção e o envio ficam com o fornecedor **Montink**; mais tarde pode entrar um **segundo fornecedor**.

**Prioridade:** o foco é **vender diretamente no Mercado Livre**. A Shopee vem em segundo lugar. A loja própria só entra **bem no futuro**: nada da v1 deve ser pensado em função dela além de o modelo de dados aceitar o canal `loja`.

Eles querem **um painel web só** para:

- ver ganhos, vendas, porcentagens e estatísticas de todos os canais num lugar só;
- receber um **diagnóstico** claro de como o negócio está indo;
- **facilitar** o trabalho do dia a dia de POD. Automatizar só onde for seguro: automação total não é o objetivo;
- ver um **gráfico dos produtos mais vendidos** e **sugestões de produtos** com base num olhar técnico;
- começar a vender **sem CNPJ**.

## 2. Objetivos, não objetivos e anti-objetivos

**Objetivos (v1)**

- Login para exatamente duas pessoas; mais ninguém entra.
- Pedidos do Mercado Livre entram sozinhos, por notificação do ML e por sincronização.
- Pedidos da Shopee entram por importação da planilha que a própria Shopee exporta.
- Custo de produção por produto e variação, por fornecedor.
- Lucro real por pedido, produto, canal e período.
- Diagnóstico em texto simples, comparando o período atual com o anterior.
- Aba Produtos com os mais vendidos e as sugestões.
- Instalável como app (PWA) no celular e no computador.

**Não objetivos (v1)**

- O painel **não cria pedidos na Montink**. Quem cria é a integração nativa Montink ↔ Mercado Livre, e o painel só lê e liga os pedidos.
- Loja própria, que fica para depois. O modelo de dados já prevê o canal `loja`.
- Integração por API com a Shopee, que fica para depois do CNPJ/MEI.
- Domínio próprio.
- Responder perguntas de clientes, publicar anúncios ou mudar preços pelo painel.

**Anti-objetivos (falha mesmo que "funcione")**

- Pagar a produção duas vezes por um pedido duplicado no fornecedor.
- Mostrar lucro errado, com taxas ou custos esquecidos, e levar a decisões ruins.
- Permitir que alguém de fora acesse o painel ou troque as contas conectadas.
- Tokens ou chaves expostos, no código, no navegador ou em logs.
- Um painel que só fica atualizado se alguém estiver com o computador ligado.

## 3. Restrições

- **Sem CNPJ no início.**
  - O Mercado Livre aceita vendedor pessoa física (CPF), e o OAuth funciona com conta de CPF.
  - A API da Shopee (Open Platform) exige CNPJ/MEI, inscrição estadual e venda recente, por isso a Shopee entra por importação de CSV.
  - A API da Montink depende do plano: o token fica em "Adicionar Apps → API Montink". **Confirmar com a Montink** se o plano libera a API e se a integração nativa com o ML cria o pedido sozinha.
- **Plano gratuito:** Vercel Hobby e Supabase Free.
  - O cron da Vercel Hobby roda **no máximo 1 vez por dia**. A atualização frequente vem das notificações do ML, de um botão "Atualizar agora" e de sincronização ao abrir o painel.
  - O Supabase Free **pausa o projeto depois de 7 dias sem atividade**. As notificações do ML e o cron diário costumam manter o projeto ativo; mesmo assim, registrar isso como risco no README.
- **O OAuth do Mercado Livre exige uma URL pública com https.** A URL grátis `*.vercel.app` atende.
- Os dois sócios não são programadores experientes. O README de deploy precisa ser passo a passo.

## 4. Abordagens consideradas

| Abordagem | Prós | Contras | Decisão |
|---|---|---|---|
| Rodar local em cada computador | Sem hospedagem | O ML exige endereço público para o OAuth e as notificações; dados divergentes ou banco na nuvem de qualquer jeito; segredos copiados nos dois computadores; só atualiza com o computador ligado | Descartada |
| **Hospedado (Vercel + Supabase), com login e instalável como PWA** | Grátis; URL `*.vercel.app` sem domínio; notificações do ML em tempo real; mesmos dados para os dois; funciona no celular | Limites do plano grátis (cron diário, pausa por inatividade) | **Escolhida pelo usuário** |
| App desktop instalado (Electron/Tauri) | Cara de programa | Mesmos problemas do modo local, e mais trabalho | Descartada |

**Base de código (decisão minha):** começar um projeto novo neste repositório, **reaproveitando as boas peças** do painel Next.js do zip `pod-completo`:

- AES-GCM de `crypto.ts`;
- HMAC da Shopee;
- ideias da migração SQL;
- análise de riscos do `ARQUITETURA.md`.

Os problemas que a revisão achou ali precisam ser corrigidos: rotas sem login, callback de OAuth inexistente, chave de idempotência que descarta atualizações, refresh de token nunca chamado, cron com segredo vazio, ausência de guarda contra pedido duplicado.

## 5. Como será feito (decisões tomadas)

### 5.1 Stack

- **Next.js** (App Router) + **TypeScript**, hospedado na Vercel.
- **Supabase**: Postgres, Auth e RLS.
- **PWA**: manifest, ícones e service worker mínimo, para instalar no celular e no computador.
- Libs de UI e gráficos: o builder escolhe com a skill `pick-ui-library`.

### 5.2 Acesso

- Supabase Auth com e-mail. O método (link mágico ou senha) fica a critério do builder.
- Tabela `membros` com os **dois e-mails permitidos**. Qualquer outro e-mail é barrado no login e no middleware.
- Um middleware protege **todas** as páginas e rotas, menos as rotas de webhook, que têm validação própria.
- RLS ligado em todas as tabelas, com políticas "só membros". A service role key só é usada no servidor.

### 5.3 Canais

| Canal | Como os dados entram (v1) | Futuro |
|---|---|---|
| Mercado Livre | OAuth do vendedor; notificações (`orders_v2`, `items`, `shipments`); sincronização sob demanda e diária | — |
| Shopee | Upload do CSV de pedidos exportado pelo Seller Centre; deduplicar pelo número do pedido | API, quando tiver CNPJ |
| Loja própria | — (o canal já existe no modelo) | Integração com a loja |

**Regras da integração com o Mercado Livre:**

- **OAuth**
  - `state` e PKCE; o cookie de `state` é apagado depois do uso.
  - A rota de callback precisa existir e coincidir com a `redirect_uri` cadastrada no ML.
  - Só um membro logado pode iniciar a conexão.
  - O painel confere se o `user_id` retornado é o vendedor esperado. Na primeira conexão, esse `user_id` fica salvo como o vendedor.
- **Tokens**
  - Ficam criptografados (AES-GCM, com AAD e versão de chave).
  - O refresh é feito **sob demanda** antes de cada chamada, com trava (`SELECT … FOR UPDATE` ou advisory lock), para as duas abas não renovarem ao mesmo tempo.
- **Notificações**
  - Validar `application_id` e `user_id`.
  - Gravar o evento cru e responder 200 rápido.
  - Processar marcando o **recurso** (o pedido) como "precisa atualizar" e buscando o estado atual na API.
  - **Não** descartar notificações repetidas do mesmo pedido.
- **Cron diário:** protegido por segredo obrigatório, com comparação em tempo constante. Se o segredo estiver vazio, retorna erro.

### 5.4 Fornecedores

- Uma interface comum de fornecedor (adapter), para ligar o segundo fornecedor sem mexer no resto. Cada adapter implementa só o que o fornecedor oferece:
  - listar pedidos e status;
  - custo por produto ou variação;
  - catálogo.
- **Montink (v1): somente leitura**
  - Lê os pedidos e status (produzindo, enviado, entregue) e liga cada um ao pedido do ML pelo número do pedido.
  - Se a API não estiver liberada no plano, o custo é cadastrado à mão e o status fica manual.
- **Guarda contra duplicidade, preparando o futuro:**
  - `pedido_fornecedor.id_externo` é **único**;
  - cada pedido de canal tem no máximo um pedido de fornecedor ativo;
  - existe a configuração `modo_producao` por canal (`nativo_fornecedor` | `painel`). Na v1, ela fica travada em `nativo_fornecedor`.
  - Se um dia o painel for criar pedidos, ele deve usar uma outbox de "intenção" e uma reconciliação antes de chamar a API.

### 5.5 Dados (esboço; o builder detalha)

- `membros`: e-mails permitidos.
- `contas_canal`: canal, ID do vendedor, tokens criptografados, status.
- `fornecedores`: Montink e o futuro segundo.
- `produtos` → `variacoes`: estampa, peça, cor e tamanho.
- `custos_fornecedor`: variação × fornecedor, com histórico.
- `anuncios`: variação × canal, com ID externo e preço.
- `pedidos` → `itens_pedido`: canal, status, valores brutos, **taxa do canal**, **frete pago pelo vendedor**, desconto e data.
- `pedidos_fornecedor`: ligação com o pedido de canal, custo real e status.
- `eventos_webhook`: payload cru, recurso e se já foi processado.
- `importacoes`: arquivos CSV da Shopee e quantas linhas foram novas ou atualizadas.
- `metricas_diarias`: agregados por dia, canal e produto, incluindo visitas do ML quando disponíveis.
- `configuracoes`: metas, alíquota de imposto (padrão 0% enquanto não houver MEI), custo fixo mensal e `modo_producao`.

### 5.6 Cálculo do lucro real

```
lucro = receita do item
      − taxa do canal (comissão + taxa fixa)
      − frete pago pelo vendedor
      − custo do fornecedor (produção + frete do fornecedor, se houver)
      − imposto (% configurável)
      − anúncios pagos (opcional, entrada manual por período)
margem % = lucro ÷ receita
```

Quando faltar um custo, o pedido aparece com o aviso **"custo incompleto"** e **não entra como lucro cheio**.

### 5.7 Telas

1. **Visão geral**
   - Cartões: faturamento, lucro real, margem %, pedidos e ticket médio, com a variação contra o período anterior.
   - Gráfico por dia, separado por canal.
   - **Diagnóstico**: frases geradas por regras simples, como "margem no ML caiu de X% para Y%: a taxa média subiu", "3 pedidos sem custo cadastrado", "produto Z vendeu 0 nos últimos 14 dias".
2. **Vendas**
   - Todos os pedidos de todos os canais, com filtros por canal, status e período.
   - Status no fornecedor.
   - Alerta de pedido sem ligação com o fornecedor depois de N horas.
3. **Produtos**
   - Gráfico dos **mais vendidos**, por quantidade e por lucro, com escolha do período.
   - Tabela por produto: vendas, visitas, conversão e margem.
   - **Sugestões** em duas partes, sempre com o motivo explicado em uma frase:
     - **Do seu histórico:** produtos com alta conversão e boa margem para impulsionar; produtos com visitas e sem vendas, que pedem revisão de preço ou foto; produtos parados.
     - **Do mercado:** tendências e mais buscados do Mercado Livre nas categorias em que vocês vendem (endpoints públicos de tendências e destaques do ML), cruzados com o que vocês já têm, para indicar o que falta no catálogo.
4. **Fornecedores**
   - Custo por variação em cada fornecedor e comparação entre eles, quando houver dois.
   - Pedidos em produção e atrasados.
5. **Importar**: upload do CSV da Shopee, com uma prévia do que vai entrar antes de confirmar.
6. **Configurações**: contas conectadas (conectar e desconectar o ML), metas, imposto, custos fixos e membros.

Tudo responsivo e utilizável no celular. Tema claro e escuro.

### 5.8 Regras de dinheiro e vínculo (decisões minhas após a revisão; o usuário pode mudar)

- **Do anúncio vendido à variação com custo: SKU padrão.**
  - Cada variação tem um SKU único no formato `ESTAMPA-PECA-COR-TAM`, por exemplo `HELLO-CAM-PRE-M`.
  - Os sócios usam **o mesmo SKU** no anúncio do ML (campo SKU / `seller_custom_field`), na Shopee e, se possível, na Montink.
  - Na fase 2, o painel **importa os anúncios do ML** e preenche a tabela `anuncios` pelo SKU.
  - Item de pedido sem SKU reconhecido vai para uma **fila "itens sem vínculo"**, onde se liga à variação com um clique. O vínculo fica salvo para as próximas vendas.
- **Cancelamento, devolução e reclamação**
  - Cancelado **antes** da produção: receita 0 e custo 0, e o pedido não entra no lucro.
  - Cancelado ou devolvido **depois** da produção: a receita é estornada e o custo do fornecedor e o frete cobrado pelo canal viram **prejuízo**.
  - Esses lançamentos contam na **data do cancelamento ou devolução**, e não na data da venda.
  - O pedido ganha os status `cancelado`, `devolvido` e `em_reclamacao`. O diagnóstico mostra a taxa de cancelamento e devolução.
- **Taxas e frete da Shopee**
  - Usar as colunas de comissão, taxa de serviço, taxa de transação e frete do CSV quando existirem.
  - Quando faltarem, estimar com as alíquotas configuradas e marcar o valor como **"estimado"**, com um selo visível.
- **Conta do Mercado Livre (decisão do usuário):** **uma conta de vendedor só**, usada pelos dois sócios. O OAuth guarda um único `user_id` de vendedor esperado, e as notificações de outro `user_id` são rejeitadas.
- **Custo fixo e anúncios pagos**
  - O lucro por pedido, produto e canal é o **lucro de contribuição**, pela fórmula da seção 5.6, sem o custo fixo.
  - A Visão geral mostra uma linha à parte, **"Resultado do mês" = lucro de contribuição − custos fixos − anúncios pagos**.

### 5.9 Como o trabalho é dividido (kira-motor)

| Tipo de trabalho | Ajudante | Skills |
|---|---|---|
| Design system: estilo, paleta, fontes | `kira-motor:interface` | `ui-ux-pro-max` |
| Telas e componentes | `kira-motor:interface` | `ui-ux-pro-max`; `make-interfaces-feel-better` no polimento |
| PWA e sensação de app no celular | `kira-motor:interface` | `mobile-native` |
| Gráficos | `kira-motor:interface` | `dataviz` |
| Banco, RLS, auth, OAuth, notificações, tokens | `kira-motor:mestre` | — |
| Rotas, adapters, importação CSV, cálculos, testes | `kira-motor:construtor` | `test-driven-development` |
| Rodar build e testes, buscas | `kira-motor:leve` | — |
| Revisão de mudanças de segurança | `kira-motor:mestre` | `requesting-code-review` |

## 6. Fases sugeridas

1. **Base**: projeto, Supabase, login dos dois, layout, design system, PWA, cadastro manual de produtos e custos, deploy na Vercel.
2. **Mercado Livre**: OAuth, notificações, sincronização, pedidos e taxas.
3. **Lucro e Visão geral**: cálculo, cartões, gráfico e diagnóstico.
4. **Produtos**: mais vendidos, tabela e sugestões (histórico e mercado).
5. **Shopee por CSV**.
6. **Montink**: leitura via API, se liberada, ou modo manual; ligação dos pedidos.
7. **Depois**: API da Shopee, segundo fornecedor, loja própria, domínio.

## 7. Fica a critério do builder

- Bibliotecas de UI, gráficos e formulários (com `pick-ui-library`).
- Nomes exatos de tabelas e colunas, índices e formato das migrações.
- Regras exatas do diagnóstico e da pontuação das sugestões, desde que cada sugestão mostre o motivo.
- Método de login (link mágico ou senha).
- Estrutura de pastas e testes.

## 8. Riscos e pontos a confirmar

- **Montink:** o plano libera a API? A integração nativa com o ML cria o pedido sozinha? Isso decide como funciona a fase 6.
- **Supabase Free pausa por inatividade.** Se acontecer, retomar pelo painel do Supabase. O README deve explicar como.
- **Formato do CSV da Shopee:** o builder precisa de um arquivo real de exemplo para o mapeamento.
- **Endpoints de tendências e destaques do ML:** confirmar quais exigem token e quais limites têm.

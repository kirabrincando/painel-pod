# Design system do Painel POD

Painel de uso diário para dois sócios lerem faturamento, lucro e margem, no computador e no celular. Tudo aqui serve a um objetivo: **ler números rápido e sem erro**.

Os tokens moram em `src/app/globals.css`. A fonte e o tema são carregados em `src/app/layout.tsx`.

## 1. Estilo

**Minimalista e funcional** (estilo "Swiss", recomendado pela `ui-ux-pro-max` para painéis de dados).

- Fundo levemente acinzentado e cartões brancos (no escuro, azul-noite e cartões um pouco mais claros). O cartão se destaca pelo contraste de fundo e por uma borda fina, com sombra bem discreta.
- Uma só cor de destaque (azul) para ações e links. Verde, âmbar e vermelho ficam reservados para **significado** (lucro, atenção, prejuízo), nunca para enfeite.
- Pouca animação: só transições curtas de hover e foco (150 a 200 ms). Nada de efeitos de vidro, gradientes ou entradas animadas; o painel é aberto várias vezes por dia e tem que parecer instantâneo.
- Densidade média: cabe bastante informação, mas com alvos de toque de pelo menos 44 px no celular.

**Por quê:** o público não é técnico e usa o painel para decidir. Menos ruído visual deixa o número em primeiro plano, e cores com função fixa evitam leituras erradas (verde é sempre "bom", vermelho é sempre "ruim").

## 2. Tema claro e escuro

- O tema segue o sistema do usuário (`prefers-color-scheme`).
- Para forçar um tema, coloque `data-theme="light"` ou `data-theme="dark"` no `<html>`. Um seletor de tema ainda não existe; quando existir, basta trocar esse atributo (e salvar a escolha).
- Os componentes **não precisam** da variante `dark:` do Tailwind: os tokens já trocam de valor sozinhos. A variante `dark:` existe e segue a mesma regra (sistema + `data-theme`), para os raros casos de exceção.
- A cor da barra do navegador no celular (`theme-color`) acompanha o fundo de cada tema **do sistema** (`prefers-color-scheme`), definida em `src/app/layout.tsx`. Ela não segue o `data-theme` forçado: com o sistema claro e `data-theme="dark"`, a barra fica clara sobre a página escura. Quando o seletor de tema existir, ele precisa atualizar também a meta `theme-color`.
- O app instalável (PWA) usa as cores do tema claro no manifest (`src/app/manifest.ts`), que só aceita uma cor; com o app aberto vale o `theme-color` acima.

## 3. Cores (tokens)

Use sempre as classes do Tailwind geradas a partir dos tokens. **Nunca escreva hex direto em componente.**

| Token CSS | Classe Tailwind | Claro | Escuro | Uso |
|---|---|---|---|---|
| `--cor-fundo` | `bg-fundo` | `#f5f7fa` | `#0b1120` | Fundo da página |
| `--cor-superficie` | `bg-superficie` | `#ffffff` | `#141c2f` | Cartões, tabelas, menus, modais |
| `--cor-texto` | `text-texto` | `#0f172a` | `#e6ebf2` | Texto principal e números |
| `--cor-texto-suave` | `text-texto-suave` | `#475569` | `#9aa6b8` | Rótulos, legendas, texto de apoio |
| `--cor-primaria` | `bg-primaria`, `text-primaria` | `#1d4ed8` | `#60a5fa` | Botão principal, links, foco, item ativo |
| `--cor-sobre-primaria` | `text-sobre-primaria` | `#ffffff` | `#0b1120` | Texto em cima da cor primária |
| `--cor-sucesso` | `text-sucesso` | `#15803d` | `#4ade80` | Lucro, margem boa, "salvo" |
| `--cor-alerta` | `text-alerta` | `#b45309` | `#fbbf24` | Margem baixa, atenção, pendência |
| `--cor-perigo` | `text-perigo` | `#b91c1c` | `#f87171` | Prejuízo, erro, ação destrutiva |
| `--cor-borda` | `border-borda` | `#d5dce5` | `#2b3649` | Divisórias e contorno de cartões (decorativo) |
| `--cor-borda-campo` | `border-borda-campo` | `#7a8799` | `#64748b` | Contorno de campos de formulário (precisa ser visível) |

Observação: no tema escuro, o botão primário usa texto escuro (`text-sobre-primaria`), porque o azul claro com texto branco não teria contraste.

### Cores por canal de venda

Fixas: cada canal tem sempre a mesma cor em gráficos, legendas e etiquetas. O tom muda um pouco entre os temas só para continuar visível.

| Token CSS | Classe Tailwind | Claro | Escuro | Canal |
|---|---|---|---|---|
| `--canal-ml` | `bg-canal-ml` | `#a87e00` | `#ffd60a` | Mercado Livre (amarelo da marca, escurecido no claro) |
| `--canal-shopee` | `bg-canal-shopee` | `#d9481f` | `#ff7a4d` | Shopee (laranja da marca) |
| `--canal-loja` | `bg-canal-loja` | `#7c3aed` | `#a78bfa` | Loja própria (roxo, longe das cores de significado) |

Regras:
- Cores de canal servem para **identificar** (série de gráfico, bolinha de legenda, faixa de etiqueta). Não use como cor de texto: no tema claro o amarelo do ML tem só 3,46:1.
- Cor nunca é a única pista: todo gráfico tem legenda com o nome do canal, e toda etiqueta de canal mostra o nome escrito.
- Shopee (laranja) e perigo (vermelho) são parecidos; por isso status de erro/prejuízo sempre vem com texto ou sinal (`−`, "Prejuízo"), nunca só com cor.

### Raio e sombra

| Token CSS | Classe Tailwind | Valor |
|---|---|---|
| `--raio` | `rounded-padrao` | `0.5rem` (8 px) nos cartões, botões e campos |
| `--sombra` | `shadow-padrao` | Claro: `0 1px 2px rgb(15 23 42 / .06), 0 1px 3px rgb(15 23 42 / .08)`. Escuro: sombra preta mais forte, quase imperceptível; quem separa é a borda |

Use `rounded-full` só em etiquetas pequenas (pílulas) e avatares.

## 4. Contraste (WCAG 2.1, calculado)

Mínimos: 4,5:1 para texto, 3:1 para elementos gráficos e contornos de campos.

**Tema claro**

| Cor | sobre `fundo` | sobre `superficie` |
|---|---|---|
| texto | 16,63 | 17,85 |
| texto-suave | 7,06 | 7,58 |
| primaria | 6,24 | 6,70 |
| sucesso | 4,67 | 5,02 |
| alerta | 4,68 | 5,02 |
| perigo | 6,03 | 6,47 |
| borda-campo | 3,40 | 3,65 |
| canal-ml | 3,46 | 3,72 |
| canal-shopee | 4,00 | 4,29 |
| canal-loja | 5,31 | 5,70 |
| sobre-primaria em primaria | 6,70 | |

**Tema escuro**

| Cor | sobre `fundo` | sobre `superficie` |
|---|---|---|
| texto | 15,72 | 14,17 |
| texto-suave | 7,64 | 6,89 |
| primaria | 7,41 | 6,68 |
| sucesso | 10,81 | 9,74 |
| alerta | 11,28 | 10,17 |
| perigo | 6,81 | 6,14 |
| borda-campo | 3,96 | 3,57 |
| canal-ml | 13,34 | 12,03 |
| canal-shopee | 7,30 | 6,58 |
| canal-loja | 6,92 | 6,24 |
| sobre-primaria em primaria | 7,41 | |

Todas as cores de texto passam de 4,5:1 nos dois temas. `--cor-borda` (1,3 a 1,6:1) é só decorativa: não use para contorno de campo; para isso existe `--cor-borda-campo`.

## 5. Tipografia

**Fonte: IBM Plex Sans** (variável, pesos 100 a 700 num arquivo só), carregada por `next/font/google` no subconjunto `latin`, que cobre todos os acentos do português. Classe: `font-sans` (já é a padrão do `body`).

**Por quê:**
- Foi pensada para interfaces de dados e finanças: algarismos bem desenhados, `1`, `7` e `0` fáceis de distinguir.
- Tem **algarismos tabulares** (todos com a mesma largura), essenciais para colunas de valores.
- Uma família só (sem fonte mono separada) deixa o carregamento leve.
- A `ui-ux-pro-max` sugeriu Fira Code + Fira Sans, mas a fonte mono passa uma cara "técnica/código" que não combina com sócios não técnicos; IBM Plex Sans também é sugerida pela skill para painéis financeiros.

**Escala** (classes padrão do Tailwind):

| Uso | Classe | Tamanho / altura de linha | Peso |
|---|---|---|---|
| Número de destaque (cartão de KPI) | `text-3xl` (celular: `text-2xl`) | 30/36 px (24/32) | `font-semibold` |
| Título da página | `text-2xl` | 24/32 px | `font-semibold` |
| Título de seção ou cartão | `text-lg` | 18/28 px | `font-semibold` |
| Texto padrão, valores em tabela | `text-base` | 16/24 px | `font-normal` |
| Rótulo, legenda, cabeçalho de tabela | `text-sm` | 14/20 px | `font-medium` |
| Texto mínimo (nota de rodapé, eixo de gráfico) | `text-xs` | 12/16 px | `font-normal` |

Regras: nada abaixo de 12 px; campos de formulário com pelo menos 16 px no celular (evita o zoom automático do iPhone); rótulos sempre em `text-texto-suave`, valores em `text-texto`.

## 6. Espaçamento

Base de 4 px (escala padrão do Tailwind). Use só estes passos:

| Passo | Classe | px | Uso |
|---|---|---|---|
| 1 | `1` | 4 | Ícone e texto colados |
| 2 | `2` | 8 | Entre rótulo e valor; dentro de etiquetas |
| 3 | `3` | 12 | Entre itens de lista; padding de célula |
| 4 | `4` | 16 | Padding de cartão no celular; espaço entre campos |
| 6 | `6` | 24 | Padding de cartão no computador; entre cartões |
| 8 | `8` | 32 | Entre seções da página |
| 12 | `12` | 48 | Margens grandes (topo de página no computador) |

Larguras de referência: 375 px (celular), 768 px (`md`), 1024 px (`lg`), 1440 px. Sem rolagem lateral em 375 px: tabelas viram lista de cartões no celular.

## 7. Números e dinheiro

- **Algarismos tabulares em todo lugar:** o `body` já aplica `font-variant-numeric: tabular-nums`. Se algum componente sobrescrever, use a classe `tabular-nums`.
- **Dinheiro trafega como centavos inteiros** (`number`, ex.: `3850` = R$ 38,50). A conversão para texto acontece só na exibição, com `Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })` → `R$ 1.234,56` (a função `formatarBRL` da Task 6).
- **Percentual:** `Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 })` → `23,5%`.
- **Alinhamento:** valores em tabela alinhados à direita (`text-right`), rótulos à esquerda.
- **Sinal:** negativo com o sinal de menos e a cor de perigo (`−R$ 12,00` em `text-perigo`); positivo sem sinal. A cor reforça, o sinal informa.
- **Zero e vazio são diferentes:** `R$ 0,00` quando o valor é zero; `—` (travessão) quando não há dado.
- Datas em `dd/mm/aaaa` (`Intl.DateTimeFormat("pt-BR")`).

## 8. Componentes base (bibliotecas)

Escolhidas com a skill `pick-ui-library` (lista curada do Emil Kowalski).

| Necessidade | Biblioteca | Versão | Por quê |
|---|---|---|---|
| Componentes primitivos sem estilo e acessíveis (diálogo, menu, select, popover, abas, drawer, campos) | `@base-ui/react` | 1.9.0 | Cuida de foco, teclado, ARIA e fechar com Esc/clique fora; não traz estilo, então segue os nossos tokens. Inclui Drawer, útil para a navegação no celular |
| Gráficos (vendas por dia por canal, mais vendidos) | `recharts` | 3.11.3 | Indicação da lista para gráficos de painel (estáticos ou interativos). Usado a partir da fase 3 |
| (dependência do recharts) | `react-is` | ^19.3.1 | Exigida como peer pelo recharts. No `package.json` está com `^` (aceita 19.x a partir de 19.3.1), enquanto `react` e `react-dom` estão fixos em 19.3.1. Ao atualizar o React, suba o `react-is` junto para a mesma versão |

Regras de uso:
- Monte os componentes do projeto em cima do Base UI e estilize só com as classes dos tokens.
- Ícones: SVG (nunca emoji). Botão só com ícone precisa de `aria-label`.
- Foco visível: o CSS base já desenha um contorno de 2 px na cor primária em `:focus-visible`. Não remova.
- Nos gráficos, use as cores `--canal-*` para as séries, sempre com legenda.
- Toasts, tabelas grandes e outras libs ainda não foram instaladas; escolha com a `pick-ui-library` quando a tarefa pedir (ex.: Sonner para toasts).

## 9. Estados obrigatórios em toda tela

Carregando (esqueleto no formato do conteúdo, sem pular layout), vazio (frase simples + o que fazer), erro (o que aconteceu em português simples + como tentar de novo).

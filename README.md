# painel-pod
Painel web para gerenciar print on demand: Mercado Livre, Shopee, Montink e loja própria

## Guia de instalação (passo a passo)

O painel usa dois serviços com plano grátis: o **Supabase** (banco de dados e login) e a **Vercel** (onde o site fica no ar). Siga as partes na ordem. As partes 1 a 3 são feitas uma vez só.

> Os nomes de botões e menus aparecem em inglês, como nos sites. Eles podem mudar com o tempo.

### Parte 1: criar o projeto no Supabase

1. Entre em [supabase.com](https://supabase.com), crie sua conta e clique em **New project**.
2. Dê um nome (ex.: `painel-pod`), crie uma senha para o banco (guarde num gerenciador de senhas) e escolha a região de São Paulo.
3. Espere o projeto ficar pronto.
4. **Desligue o cadastro público:** **Authentication → Sign In / Providers** → desligue **"Allow new users to sign up"** e salve. **Não desligue "Confirm email".**

O plano grátis permite **só 2 projetos ativos**, somando todas as organizações em que você é dono ou administrador (projetos pausados não contam). Se não conseguir criar, pause um projeto que não esteja usando ou assine um plano pago.

### Parte 2: criar as tabelas

1. No projeto, abra o **SQL Editor** (menu da esquerda).
2. Abra o arquivo `supabase/migrations/0001_base.sql`, copie **tudo**, cole numa consulta nova e clique em **Run**. Rode este arquivo **uma vez só** (na segunda vez ele dá erro de "já existe").
3. Depois faça o mesmo com o arquivo `supabase/seed.sql`. Ele cadastra a Montink e as configurações iniciais, e pode ser rodado de novo sem problema.

### Parte 3: liberar o acesso dos dois sócios

Só os dois sócios entram. Não existe cadastro pela tela: os usuários são criados no painel do Supabase.

1. **Crie os dois usuários:** **Authentication → Users → Add user → Create new user**, com e-mail e senha, **marcando "Auto Confirm User"**.
   - O e-mail precisa estar confirmado. Sem isso o login não entra e a tela avisa que o e-mail ainda não foi confirmado.
   - Não use **Send invitation**: o painel não tem tela para o convidado criar a senha.
   - O painel também não tem "esqueci minha senha". Guardem as senhas num gerenciador de senhas.
2. **Autorize os e-mails:** no **SQL Editor**, rode o comando abaixo trocando pelos e-mails e nomes reais. Escreva os e-mails **em minúsculas**, iguais aos do passo 1:

   ```sql
   insert into public.membros (email, nome) values
     ('socio.um@exemplo.com',   'Sócio Um'),
     ('socio.dois@exemplo.com', 'Sócio Dois');
   ```

Quem entra com um e-mail que não está em `membros` tem a sessão encerrada e volta para o login com o aviso "Este e-mail não tem acesso ao painel".

### Parte 4: preencher o `.env.local` (para rodar no seu computador)

O `.env.local` é o arquivo com o endereço e as chaves do seu projeto.

1. Na pasta do projeto, faça uma cópia do arquivo `.env.example` com o nome `.env.local`.
2. Preencha as duas primeiras linhas, sem aspas e sem espaços. A terceira fica em branco:

   | Linha no arquivo | O que colar | Onde achar no Supabase |
   |---|---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | o endereço do projeto (começa com `https://`) | botão **Connect**, no topo, ou **Project Settings → Data API → Project URL** |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | a **Publishable key** (começa com `sb_publishable_`) | **Project Settings → API Keys**, aba **Publishable and secret API keys** |
   | `SUPABASE_SERVICE_ROLE_KEY` | **deixe em branco por enquanto** (nada da fase 1 usa a **Secret key**, `sb_secret_`) | mesma aba, quando for preciso |

> **A chave `sb_secret_` é segredo:** ela passa por cima de todas as proteções do banco. Nunca coloque essa chave numa linha que comece com `NEXT_PUBLIC_` (tudo o que começa assim vai para o navegador de quem abre o site), nem em mensagem, print ou no GitHub. O `.env.local` já está configurado para não ir para o Git.

### Parte 5: rodar no seu computador

1. Instale o [Node.js](https://nodejs.org), versão 24 (LTS).
2. Abra um terminal na pasta do projeto e rode, um de cada vez:

   ```
   npm install
   npm run dev
   ```

3. Abra `http://localhost:3000` no navegador e entre com o e-mail e a senha criados na parte 3.
4. Para desligar, aperte `Ctrl+C` no terminal.

Mudou o `.env.local`? Desligue e rode `npm run dev` de novo. Se faltar o endereço ou a Publishable key, a tela de login diz qual é.

### Parte 6: colocar no ar com a Vercel

**Antes do primeiro deploy:** o código do painel **ainda não está no GitHub**. O repositório existe, mas só tem o commit inicial. Alguém precisa fazer o **commit** dos arquivos e o **push** para o GitHub (peça ajuda se nunca fez isso). Confira no site do GitHub que aparecem as pastas `src` e `supabase` e o arquivo `package.json`, e que **não** aparece o `.env.local`.

Depois:

> **Confira o plano antes:** pelo que sabemos, o plano **Hobby** (grátis) da Vercel é só para uso não comercial. Leia os termos antes do deploy e, se for o caso, use o **Pro** ou outra hospedagem.

1. Entre em [vercel.com](https://vercel.com) com a conta do GitHub.
2. Clique em **Add New → Project** e importe o repositório `painel-pod`.
3. Antes de publicar, abra **Environment Variables** e cadastre as duas variáveis, com os mesmos nomes e valores do `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (a `sb_publishable_`)

   `SUPABASE_SERVICE_ROLE_KEY` (a `sb_secret_`) fica em branco por enquanto: não cadastre, nada da fase 1 usa.
4. Clique em **Deploy** e espere terminar.
5. Abra o endereço `...vercel.app` que a Vercel mostrar e teste o login dos dois.

**Se mudar uma variável na Vercel** (em **Settings → Environment Variables**), é preciso publicar de novo: **Deployments** → menu `...` do último deploy → **Redeploy**. As variáveis `NEXT_PUBLIC_*` são gravadas no site durante o build; só salvar a variável não muda o que já está no ar. (No seu computador, quem usa `npm run build` também precisa rodar o build de novo.)

## Problemas comuns

### O Supabase pausou o projeto

No plano grátis, o Supabase **pausa o projeto com pouca atividade durante 7 dias**, e o painel para de funcionar. Hoje nada no painel acessa o banco sozinho: o que evita a pausa é vocês usarem. O Supabase costuma mandar um e-mail de aviso ao dono do projeto antes; ao receber, abra o painel e navegue um pouco.

Para retomar:

1. Entre no [painel do Supabase](https://supabase.com/dashboard).
2. Escolha a organização e o projeto pausado.
3. Clique em **Resume project** e confirme. Os dados e as configurações voltam como estavam.

Há um prazo de **90 dias** depois da pausa para retomar por esse botão. Não deixem passar.

### Muitas tentativas de senha errada

O Supabase limita as tentativas de login por endereço de internet (IP), e quem fala com ele é o **servidor** do painel, não o seu celular ou computador. Por isso, muitas tentativas erradas seguidas podem **bloquear os dois sócios** por um tempo. Nesse caso a tela avisa que houve muitas tentativas e pede para esperar. Pare de tentar, espere alguns minutos e tente de novo com a senha certa.

## Para quem for programar

- Comandos: `npm test`, `npm run lint` e `npm run build`.
- **Toda migração nova precisa repetir o `revoke` de `anon` e declarar os `grant`:** o Supabase pode dar acesso a `anon` em tabela nova e pode não dar nenhum ao `service_role`. Faça como em `supabase/migrations/0001_base.sql`: revogue os privilégios, conceda a `authenticated` só o necessário e ao `service_role` o que o servidor usa, ligue o RLS e crie as políticas com `is_membro()` (vale também para views e funções novas).

# Controle Financeiro — PWA com sincronização com a planilha

App instalável (PWA) do controle financeiro, sincronizado de verdade com a
planilha **Controle Financeiro - Wallace** do Google Planilhas: sobra do mês,
faturas, categorias, contas fixas e **todos os lançamentos** (incluindo os da
esposa e do pai) vêm da planilha, e os lançamentos feitos no app são gravados
nela.

A ponte entre o app e a planilha é um script seu (Google Apps Script) que roda
na sua conta Google. Você faz a configuração abaixo **uma única vez**.

---

## Passo a passo da sincronização (uma vez só)

### 1. Criar o script na planilha
1. Abra a planilha **Controle Financeiro - Wallace** no Google Planilhas
   (pelo computador é mais fácil).
2. Menu **Extensões → Apps Script**. Vai abrir o editor de scripts.
3. Apague todo o código que estiver lá (geralmente um `function myFunction()`).
4. Abra o arquivo **`apps-script/Code.gs`** deste pacote, copie **todo** o
   conteúdo e cole no editor.
5. Na linha `var CHAVE_SECRETA = 'TROQUE_ESTA_CHAVE';`, troque
   `TROQUE_ESTA_CHAVE` por uma chave secreta sua — uma frase longa que só você
   sabe, por exemplo `minha-chave-do-financeiro-2026`. Mantenha as aspas.
   **Guarde essa chave**: é a mesma que vai no app.
6. Clique no ícone de **salvar** (disquete) ou `Ctrl+S`.

### 2. Publicar o script como App da Web
1. No editor, botão **Implantar → Nova implantação**.
2. Na engrenagem ⚙️ ao lado de "Selecionar tipo", escolha **App da Web**.
3. Preencha:
   - **Descrição**: `Controle Financeiro PWA` (qualquer texto)
   - **Executar como**: **Eu** (seu e-mail)
   - **Quem pode acessar**: **Qualquer pessoa**
4. Clique em **Implantar**. O Google vai pedir autorização:
   **Autorizar acesso** → escolha sua conta → se aparecer "O Google não
   verificou este app", clique em **Avançado → Acessar (nome do projeto)** →
   **Permitir**. (É o seu próprio script acessando a sua própria planilha.)
5. Copie a **URL do App da Web** (termina com `/exec`).

> **Por que "Qualquer pessoa"?** O app no seu celular não está logado na sua
> conta Google, então o script precisa aceitar a chamada — mas ele só responde
> para quem manda a **chave secreta** certa. Sem a chave, a resposta é só um
> erro de "não autorizado", sem nenhum dado. Por isso a chave precisa ser uma
> frase que ninguém adivinhe, e você não deve compartilhar a URL + chave.

### 3. Conectar no app
1. Abra o app no celular, entre com seu login.
2. Aba **Ajustes → Sincronização com a planilha**.
3. Cole a **URL do Apps Script** e a **chave secreta** (a mesma do passo 1.5).
4. Toque em **Salvar e sincronizar**. Em alguns segundos os dados da planilha
   aparecem: lançamentos completos, filtros Esposa/Pai preenchidos, categorias
   e faturas atualizadas.

Pronto. Daí em diante:
- Ao abrir o app (e ao tocar em **↻ Atualizar**), ele busca os dados da planilha.
- Lançamento feito no app é gravado na aba **Lançamentos** e, se for no
  cartão, soma na fatura da aba **Cartões**.
- Sem internet, o app mostra a última sincronização e guarda os lançamentos
  novos numa fila; quando a conexão voltar, envia tudo sozinho.

### Se um dia você alterar o Code.gs
Cole o código novo no editor e faça **Implantar → Gerenciar implantações →
✏️ editar → Versão: Nova versão → Implantar**. Assim a URL continua a mesma.

---

## Instalar o app no celular

Os arquivos `index.html`, `manifest.json`, `sw.js`, `icon-192.png` e
`icon-512.png` precisam estar hospedados juntos num endereço **HTTPS** seu
(GitHub Pages, Netlify, Vercel…). Depois é só abrir o link no Chrome do
celular e tocar em **Instalar app** (ou menu ⋮ → Instalar app).

> Republicando esta versão no mesmo endereço da anterior, o app atualiza
> sozinho no aparelho (o cache subiu para a v4). Seu login com nome/e-mail/
> senha continua o mesmo — nada de cadastro novo.

## Segurança — o que protege o quê

- **Login do app** (nome, e-mail e senha, com "lembrar meu login"): protege o
  app neste aparelho; a senha fica guardada só como hash SHA-256. No app
  aparece só o seu nome — o e-mail serve apenas para entrar.
- **Chave secreta do Apps Script**: é o que protege a planilha. Quem tiver a
  URL **e** a chave consegue ler e gravar lançamentos. Não compartilhe os
  dois juntos. Se desconfiar que vazou, troque a chave no script (passo 1.5),
  publique nova versão e atualize a chave no app.
- **Dados no arquivo**: sem sincronização configurada, o app mostra um retrato
  dos valores de 24/12/2026 que está dentro do `index.html`. Quem tiver o link
  do app e conhecimento técnico consegue ler esse retrato — por isso hospede
  num endereço só seu e não compartilhe o link.
- A URL e a chave ficam salvas só no navegador do seu aparelho.

# Plano 13: tela de login nova (feat 42)

Status: implementado. Issue #94.

## Problema e resultado

A tela `/entrar` é a porta de entrada dos quatro perfis e tem visual genérico. Passa a seguir o protótipo novo da marca, sem mudar o que ela faz.

Referências:

- Tela: `docs/Fominha.html` (abre direto no navegador). É a fonte de cores, medidas, textos, ícones, logo, foto e pontos de quebra.
- Comportamento atual: planos 03 (login) e a implementação em `src/app/features/entrar/`. Este plano substitui o visual da feat 10.

## User stories

132. Como visitante, vejo a tela de login com a marca nova: painel laranja com logo, chamada, foto e formas de pagamento.
133. Como usuário, mostro e escondo a senha que digitei.
134. Como visitante, encontro "Criar conta" e, em "Seja parceiro", os cadastros de restaurante e de entregador.
135. Como cliente, informo o código de 6 dígitos numa etapa com o mesmo visual.
136. Como usuário, uso a tela nova no celular, só com teclado ou com leitor de tela.

## Decisões e escopo

### Alcance

- Só `/entrar`, incluindo a etapa do código. Cores, fontes e logo novos não saem dessa tela. As demais, inclusive os três cadastros, continuam com a identidade atual: a divergência é aceita até uma próxima spec.
- Favicon, `index.html`, tema do Material em `styles.scss` e título da aba não mudam.

### Conteúdo

- Painel: logo "Fominha", "Bateu aquela fominha?" com o sublinhado, foto com os desenhos. O slogan é um parágrafo; o `h1` da tela passa a ser "Que bom te ver!".
- Formulário: "Que bom te ver!", "Entre na sua conta para continuar.", campos "E-mail" (`seu@email.com`) e "Senha" (`Digite sua senha`), botão "Entrar".
- A frase "Use o email e a senha do seu cadastro. Clientes, restaurantes, entregadores e Admin entram por aqui." sai.
- Cadastros, como links de verdade: "Ainda não tem conta? Criar conta" → `/clientes/cadastro`; "Seja parceiro" com "Cadastrar restaurante" → `/restaurantes/cadastro` e "Ser entregador" → `/entregadores/cadastro`.
- Pagamentos: lista "Dinheiro", "Pix", "Cartão", no pé do painel em tela larga e no pé da página em tela estreita.

### Campos

- Rótulo acima do campo, ícone à esquerda, sem asterisco; os dois seguem marcados como obrigatórios para o leitor de tela.
- O botão da senha alterna "Mostrar senha" e "Ocultar senha". Não envia o formulário, não dispara a validação do campo e devolve o foco à senha com o cursor no mesmo lugar. Ao enviar, a senha volta a ficar oculta (não é apagada).
- Ficar com Angular Material restilizado ou usar campos nativos é escolha de implementação. O que vale é o desenho e o comportamento abaixo.

### Comportamento mantido

Não mudam: chamadas à API, sessão, destino após o login, mensagens de erro atuais (não as do protótipo), momento em que os erros aparecem (ao sair do campo e ao enviar), foco no primeiro campo inválido, botão que não duplica o envio, aviso e anúncio de sessão expirada, e toda a etapa do código (contagem, reenvio, "Voltar", anúncios).

### Etapa do código e avisos

O protótipo não os desenha. Usam os mesmos campos, botões, fontes e cores:

- "Confirmar" como botão principal, "Reenviar código" como botão com borda, "Voltar" como link.
- "Que bom te ver!" continua; "Entre na sua conta para continuar.", os cadastros e "Seja parceiro" não aparecem.
- Erro de login e "Sua sessão expirou." ficam acima dos campos, com as cores de erro e de aviso atuais.

### Layout

- A partir de 56rem de largura: duas colunas iguais. Abaixo: o painel vira cabeçalho compacto e o formulário vem em seguida. Em celular deitado (altura até 30rem), o cabeçalho encolhe e o slogan some.
- Sem rolagem horizontal até 320px. Rolagem vertical é permitida; nada fica cortado.
- `prefers-reduced-motion` e cores forçadas seguem o protótipo.

### Recursos

- Fontes servidas pelo app: DM Sans (400 e 700) e Poppins (700), de preferência por `@fontsource`, como a Roboto. Nenhuma requisição a outro serviço.
- A foto sai do protótipo (WebP 1536×1024, cerca de 480 KB) para um arquivo do app, otimizada para no máximo 200 KB sem perda visível, com o texto alternativo do protótipo. O direito de uso foi confirmado pelo solicitante em 29/12/2026.
- O orçamento de estilo por componente (`angular.json`: aviso em 4 kB, erro em 8 kB) provavelmente não comporta a tela. Primeiro separar em componentes (painel e formulário); só aumentar o orçamento se ainda assim não couber, e registrar isso no PR.

### Contraste

- Texto do formulário, inclusive `placeholder` e botão: contraste AA. O cinza do `placeholder` do protótipo (`#807776`, cerca de 4,4:1) deve escurecer um pouco.
- Painel laranja: cores do protótipo, mesmo abaixo de AA ("fominha?" amarelo, cerca de 2,3:1; texto branco, incluindo as formas de pagamento em tela larga, cerca de 2,7:1 no centro). Desvio aceito.

### Fora do escopo

"Esqueci minha senha" (a API não tem recuperação), as janelas de simulação do protótipo, "lembrar de mim", login social, modo escuro e mudanças nas outras telas.

## Exemplos de aceite

| Ação | Resultado esperado |
|---|---|
| Abrir `/entrar` em 1280×800 | Como o protótipo, sem "Esqueci minha senha" e sem rolagem |
| Abrir em 360px e em 320px | Cabeçalho compacto, sem rolagem horizontal |
| Digitar a senha e acionar "Mostrar senha" | Texto visível, botão "Ocultar senha", foco na senha, sem erro |
| Senha vazia com o foco nela, clicar em "Mostrar senha" | Nenhum "Campo obrigatório." aparece |
| Sair de "E-mail" vazio e, com o erro surgindo, clicar em "Entrar" uma vez | O clique vale: os dois erros aparecem; o erro não empurra o botão para fora do ponteiro |
| Enter em "E-mail" com tudo preenchido | Envia o login; não aciona o botão da senha |
| Senha errada | "Email ou senha inválidos." acima dos campos, anunciado |
| Cliente com email e senha certos | Etapa do código no visual novo, sem cadastros |
| "Criar conta" | Abre `/clientes/cadastro`, com a identidade antiga |
| Visitante abre `/pedidos?status=CONFIRMADO` e entra | Volta ao mesmo endereço, como hoje |
| Ir de `/entrar` para um cadastro | Fonte e cores do cadastro iguais às de antes |

## Verificação

| Comportamento | Por onde | O que não pega |
|---|---|---|
| Textos, links, botão da senha, erros, foco, etapa do código | `login.spec.ts`: testes pelo DOM com HTTP simulado. Os atuais que citam textos, rótulos ou elementos antigos são ajustados; os de comportamento continuam valendo | Aparência, contraste, clique perdido por deslocamento |
| Login e código de ponta a ponta, volta ao destino | Navegador com a API e o Mailpit | Falhas 429 e 503: só nos testes |
| Larguras 1280, 810, 360, 320 e 780×360 deitado; fontes e foto locais; clique em "Entrar" com erro surgindo | Navegador, comparando com o protótipo em 1280 e 360px | Julgamento visual: revisão humana (#97) |
| Outras telas sem mudança de fonte e cor | Navegador, nos três cadastros e na lista de restaurantes | Telas que exigem sessão não são conferidas uma a uma |
| Build | `npm run build` sem erro de orçamento | — |
| Leitor de tela | Revisão humana (#97) | Pendente |

## Pontos em aberto

Nenhum impediu o merge. Revisão visual humana e com leitor de tela: pendentes na #97. Levar a identidade nova às outras telas fica para outra spec.

# Plano 14: lista pública nova (feat 43)

Status: implementado. Issue #99.

## Problema e resultado

A lista pública (`/`) é a página inicial e ainda usa o visual antigo, diferente do login novo. Passa a seguir o protótipo da marca, só com os dados que a API devolve, sem mudar o que ela faz.

Referências (ficam fora do git, em `docs/`):

- Tela: `docs/Fominha-Restaurantes.html` (abre direto no navegador). É a fonte de cores, medidas, ícones, desenhos e pontos de quebra, no modo "lista compacta".
- Imagem dos cartões: `docs/restaurante-padrao.webp`.
- Comportamento atual: plano 09 e `src/app/features/restaurantes/`. Este plano substitui o visual da feat 30.
- Identidade nova já aplicada: plano 13 e `src/app/features/entrar/`.

## User stories

137. Como visitante, vejo a página inicial com a marca nova: banner laranja com chamada, foto e busca.
138. Como visitante, vejo cada restaurante num cartão compacto com imagem, cidade, taxa e se está aberto.
139. Como visitante, chego ao cadastro de cliente por "Criar conta", no cabeçalho.
140. Como visitante, uso a tela nova no celular, só com teclado ou com leitor de tela.

## Decisões e escopo

### Alcance

- Só `/`. Cores, fontes e cabeçalho novos não saem dessa tela. As demais, inclusive o cardápio, continuam como estão: a divergência é aceita até uma próxima spec.
- O cabeçalho atual é compartilhado com outras telas, que não podem mudar.
- A API não muda. Favicon, `index.html`, tema do Material em `styles.scss` e título da aba não mudam.

### Cabeçalho

| Quem | Itens |
|---|---|
| Visitante | "Restaurantes", "Entrar", "Criar conta" (→ `/clientes/cadastro`) |
| Cliente | "Restaurantes", "Meus pedidos", "Minha conta", nome com o menu "Sair" |
| Entregador (e sessão sem área própria) | "Restaurantes", "Sair" |

- Marca "Fominha" com o desenho da tigela do protótipo. Não vira link, como hoje.
- O protótipo só desenha o visitante. Os outros estados usam as mesmas fontes, cores e botões.

### Banner e busca

- `h1` "Onde vamos pedir hoje?", com "hoje?" em amarelo e o sublinhado.
- Foto do hambúrguer com os desenhos, decorativa. É a mesma foto do login (`public/login-hamburguer.webp`): reaproveitar.
- Busca dentro do banner: "Nome do restaurante" (`Digite o nome`), "Cidade" (`Digite a cidade`) e "Buscar". Sem sugestão de cidades.
- Link "Ir para a busca" visível só ao receber o foco.
- Sai a frase "Busque pelo nome ou pela cidade. Acentos e maiúsculas não importam."

### Lista

- Acima dos cartões, o total ("1 restaurante encontrado", "N restaurantes encontrados") como título de nível 2; o nome de cada restaurante passa a nível 3.
- Cartão: imagem padrão à esquerda (quadrada, recortada pelo centro, texto alternativo vazio), nome, "Cidade/UF · Entrega R$ 7,90" e o selo "Aberto" ou "Fechado agora".
- Taxa zero: "Entrega grátis", em verde.
- Fechado: selo cinza, sem esmaecer o cartão.
- O cartão inteiro leva ao cardápio, inclusive o fechado.
- A imagem vai para `public/`. A inicial colorida sai desta tela e continua nas outras.
- Grade como no protótipo: 3 colunas em tela larga, 2 até 65rem, 1 até 48,5rem (2 entre 45,5rem e 48,5rem).

### Rodapé

- 20 por página, sem seletor. Intervalo ("1–20 de 41") e botões com texto "Anterior" e "Próxima".
- Sai "Itens por página: 20".

### Comportamento mantido

Não mudam: chamadas à API, busca e página no endereço, voltar e avançar, correção de página além do fim, mensagens de falha e de vazio, "Tentar novamente", redirecionamentos por perfil, lugar do foco e textos anunciados.

Carregando, falha e vazio não estão desenhados para os dados reais: usam as fontes, cores e botões novos (o vazio segue o desenho do protótipo, com o texto atual e sem botão).

### Acessibilidade e recursos

- Texto e controles: contraste AA. No banner valem as cores do protótipo, mesmo abaixo de AA (mesmo desvio do plano 13).
- Sem rolagem horizontal até 320px, inclusive com nome longo sem espaços.
- `prefers-reduced-motion` e cores forçadas como no plano 13.
- Fontes DM Sans e Poppins, já servidas pelo app. Nenhuma requisição a outro serviço.
- Se o orçamento de estilo por componente (`angular.json`) não couber, primeiro separar em componentes; só aumentar o orçamento se ainda não couber, e registrar no PR.

### Fora do escopo

Categorias, filtros, "Abertos agora", ordenação, nota, prazo, prato e preço, busca por prato, favoritos, foto por restaurante, galeria, seletor de itens por página, janelas de detalhes e de acesso, aviso de "catálogo de demonstração" e mudanças nas outras telas.

## Exemplos de aceite

| Ação | Resultado esperado |
|---|---|
| Visitante abre `/` em 1280px | Banner, busca e 3 colunas como no protótipo, sem categorias nem ordenação |
| Abrir em 360px e em 320px | 1 coluna, sem rolagem horizontal |
| Restaurante fechado | Selo "Fechado agora", cartão sem esmaecer, clique abre o cardápio |
| Restaurante com taxa 0 | "Fortaleza/CE · Entrega grátis" |
| Buscar "pizza" em "fortaleza" | Endereço `/?nome=pizza&cidade=fortaleza`, como hoje |
| Lista com 41 | "1–20 de 41", "Anterior" desabilitado, "Próxima" leva a `/?pagina=2` |
| "Criar conta" | Abre `/clientes/cadastro` |
| Cliente logado | Cabeçalho novo com "Meus pedidos", "Minha conta" e o menu "Sair", sem "Criar conta" |
| Abrir um cartão | Cardápio com cabeçalho, fonte e cores de antes |

## Verificação

| Comportamento | Por onde | O que não pega |
|---|---|---|
| Textos, cabeçalho por perfil, cartões, busca, paginação, foco, anúncios | `restaurantes.spec.ts`: testes pelo DOM com HTTP simulado. Ajustar os que citam a inicial colorida, `.fechado`, `h2` e os textos antigos; os de comportamento continuam valendo | Aparência, contraste |
| Busca e paginação de ponta a ponta | Navegador com a API | — |
| Larguras 1280, 810, 360 e 320; fontes e imagens locais | Navegador, comparando com o protótipo em 1280 e 360px | Julgamento visual: revisão humana |
| Outras telas sem mudança | Navegador, no cardápio e num cadastro | Telas que exigem sessão não são conferidas uma a uma |
| Build | `npm run build` sem erro de orçamento | — |
| Cabeçalho do cliente com nome longo, perto de 800px | Navegador | — |
| Leitor de tela | Revisão humana | Pendente |

## Pontos em aberto

Nenhum.

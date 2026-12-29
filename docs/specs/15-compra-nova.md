# Plano 15: compra com a identidade nova (feats 44 a 50)

Status: feats 44 (#104), 45 (#105), 46 (#106), 47 (#107), 48 (#108) e 49 (#109) implementadas. Demais pendentes.

## Problema e resultado

A pessoa entra e escolhe o restaurante em telas novas, e ao abrir o cardápio volta para o visual antigo. O cardápio, a sacola, o "Finalizar pedido" e a tela do pedido passam a seguir o roteiro da marca, continuando a fazer pedidos de verdade.

Referências:

- Roteiro: `docs/Fominha-Roteiro-Completo.html` (fora do git). As telas do cardápio, da sacola e do pagamento aparecem em "Apresentar", etapas 4 a 13, em "Computador" e "Celular". É a fonte de cores, medidas, ícones e pontos de quebra.
- Identidade já aplicada: planos 13 e 14.
- Comportamento atual: planos 10, 11 e 12. Este plano substitui o visual das feats 34 e 40.

## Contrato

A API não muda. O cardápio não traz foto de produto nem tipo de comida. As formas de pagamento são `DINHEIRO`, `PIX` e `CARTAO_CREDITO`: não há "cartão na entrega".

## User stories

141. Como cliente, vejo a mesma marca do começo ao fim da compra.
142. Como visitante, vejo o cardápio com o restaurante em destaque e os produtos em cartões.
143. Como visitante, adiciono um produto tocando no cartão.
144. Como visitante, busco um produto no cardápio.
145. Como visitante, vejo quantos itens tenho e quanto escrevi na observação.
146. Como visitante, limpo a sacola de uma vez, com confirmação.
147. Como visitante no celular, abro a sacola sem rolar até o fim do cardápio.
148. Como cliente, finalizo o pedido e o acompanho em telas com o visual novo.
149. Como visitante, faço tudo só com teclado ou leitor de tela.

## Decisões e escopo

### Alcance

- Identidade nova por inteiro: cardápio e sacola, "Finalizar pedido" e a tela do pedido, incluindo os diálogos e avisos que elas abrem.
- "Meus pedidos" e "Minha conta" recebem só o cabeçalho novo. O corpo não muda.
- Restaurante, Admin e os cadastros não mudam. Favicon, `index.html` e o tema em `styles.scss` não mudam.

### Cabeçalho

- O cabeçalho da lista (plano 14) passa a ser o único das telas do visitante e do cliente; o antigo sai.
- Itens por perfil como hoje, mais "Criar conta" para o visitante. No cardápio, "Restaurantes" fica marcado; "Meus pedidos" e "Minha conta", nas telas deles.
- "Ir para a busca" continua só na lista.

### Cardápio

- Banner laranja: tigela, nome (`h1`), "Aberto" ou "Fechado agora", cidade/UF e "Taxa de entrega R$ 7,90" ("Entrega grátis" quando zero). Mantém "← Restaurantes". Sem foto.
- Categorias: botões só com o nome, sem ícones. A escolhida fica destacada (a primeira, ao abrir); o clique leva à seção, como hoje.
- Produtos em grade (1 coluna quando não couberem 2): imagem padrão (`restaurante-padrao.webp`, texto alternativo vazio), nome, descrição quando houver e preço.
- O cartão inteiro adiciona. O controle continua sendo o botão "Adicionar {nome} à sacola", cuja área cobre o cartão. Depois de adicionar, o "+" vira "✓" por cerca de 1 s.
- Fechado e limite de unidades como hoje.

### Busca no cardápio

- Filtra enquanto se digita, só nesta tela, sem chamar a API e sem ir para o endereço.
- Todas as palavras precisam estar no nome do produto ou no da categoria, sem diferenciar acentos nem maiúsculas.
- Categorias sem resultado somem. Sem nenhum: "Nenhum item encontrado", "Tente outro nome ou veja o cardápio completo." e "Ver cardápio completo".
- "Limpar busca" aparece com texto digitado. Limpar pelos dois botões devolve o foco ao campo.
- Escolher uma categoria limpa a busca.
- A quantidade encontrada é anunciada ("1 item encontrado.", "N itens encontrados.").

### Sacola

- Mostra o total de unidades ("1 item", "4 itens").
- A observação é um campo que cresce com o texto, com contador ("22/200"). Salva ao digitar, como hoje.
- "Limpar" pergunta "Limpar sacola?" / "Todos os itens e suas observações serão removidos.", com "Cancelar" (foco inicial) e "Limpar sacola". Depois de limpar, o foco vai para o título da sacola.
- Só a sacola do restaurante aberto tem "Limpar". O aviso de sacola em outro restaurante continua como hoje.

### Sacola no celular

- Abaixo de 58rem, com itens deste restaurante, uma barra fixa mostra a quantidade, "Ver sacola" e o total com a entrega. A barra não cobre o último produto nem o controle focado.
- "Ver sacola" abre a sacola por cima. Fecha com o X, Esc ou toque fora, devolvendo o foco ao botão.
- Se a sacola ficar vazia lá dentro, a janela e a barra somem e o foco vai para o título da tela.
- Ao alargar a tela para 58rem ou mais, a janela fecha.
- A partir de 58rem, a sacola fica ao lado, como hoje.

### Finalizar pedido e tela do pedido

- Continuam em páginas próprias (`/pagamento` e `/pedidos/{codigo}`). O roteiro as desenha como uma janela de simulação: usa-se o estilo dela (cartões, linhas de itens, opções de pagamento, botão principal), sem textos nem passos novos.
- Nada muda no que fazem: endereço, troco, cartão, PIX, falhas de envio, conferência, consulta a cada 5 s, foco e anúncios.

### Acessibilidade e recursos

- Texto e controles com contraste AA; botões laranja com texto usam o tom escuro do "Criar conta" quando o do protótipo não alcançar. Nos banners valem as cores do protótipo (desvio do plano 13).
- Sem rolagem horizontal até 320px. `prefers-reduced-motion` e cores forçadas como no plano 13.
- Fontes e imagens servidas pelo app.
- Se o orçamento de estilo por componente não couber, separar em componentes antes de aumentá-lo.

### Fora do escopo

Simulação de pagamento, "cartão na entrega", pagamento em janela, favoritos, foto por produto, ícones por categoria, guardar a busca do cardápio, o roteiro guiado em si e mudanças no backend.

## Exemplos de aceite

Sacola: 1 Pizza Calabresa (R$ 25,00), 1 Pizza Portuguesa (R$ 30,00) e 2 Águas Minerais (R$ 3,00), taxa R$ 7,90.

| Ação | Resultado esperado |
|---|---|
| Montar a sacola | "4 itens", subtotal R$ 61,00, total R$ 68,90 |
| Tocar no nome do produto no cartão | Adiciona 1 unidade, uma só |
| Tocar no cartão com o restaurante fechado | Nada é adicionado |
| Buscar "agua" | Só "Água Mineral"; a sacola não muda |
| Buscar "bebidas" | Todos os produtos da categoria Bebidas |
| Buscar "xyz" e "Ver cardápio completo" | Cardápio inteiro, foco no campo vazio |
| "Sem cebola, por favor." na Calabresa | "22/200"; aparece no resumo do finalizar |
| "Limpar" e "Cancelar" | Sacola intacta |
| 390px, 4 itens | Barra com 4, "Ver sacola" e R$ 68,90 |
| 390px, sacola de outro restaurante | Sem barra; o aviso continua na página |
| PIX confirmado | Tela do pedido no visual novo, com "Copiar" e a hora, como hoje |
| Abrir "Minha conta" como cliente | Cabeçalho novo, corpo igual ao de antes |
| Abrir o painel do restaurante | Nada mudou |

## Feats

Cada uma entrega algo que se testa sozinho.

| Feat | Entrega | Depende de | Stories |
|---|---|---|---|
| 44 | Cabeçalho novo em todas as telas do visitante e do cliente; o antigo sai | — | 141 |
| 45 | Cardápio e sacola no visual novo, com cartões que adicionam | 44 | 142, 143 |
| 46 | Busca no cardápio | 45 | 144 |
| 47 | Contagem de itens, contador da observação e "Limpar" | 45 | 145, 146 |
| 48 | Barra e janela da sacola no celular | 47 | 147 |
| 49 | "Finalizar pedido" no visual novo | 44 | 148 |
| 50 | Tela do pedido no visual novo | 44 | 148 |

Teclado, foco, leitor de tela e larguras (story 149) fazem parte do aceite de cada feat. Depois delas, uma revisão humana do conjunto.

## Verificação

| Comportamento | Por onde | O que não pega |
|---|---|---|
| Cabeçalho, cartões, busca, sacola, barra, janela, foco e anúncios | Testes pelo DOM com HTTP simulado; os atuais de comportamento continuam valendo | Aparência, contraste, área de toque real |
| Regras da sacola, falhas de envio, PIX | Testes existentes, ajustados só onde citam estrutura antiga | Divergência entre o simulado e a API |
| Jornada das etapas 2 a 13: buscar, montar, entrar, pagar em dinheiro, PIX e cartão, ver o pedido | Navegador com a API e o Mailpit | PIX vencido: só nos testes |
| 1280, 810, 360 e 320px; fontes e imagens locais | Navegador, comparando com o roteiro em "Computador" e "Celular" | Julgamento visual: revisão humana |
| Telas fora do alcance | Navegador, num painel e num cadastro | Nem todas as telas são conferidas |
| Build | `npm run build` sem erro de orçamento | — |
| Leitor de tela | Revisão humana | Pendente |

## Pontos em aberto

Nenhum impede o início.

- O roteiro não desenha restaurante fechado, carregando, falha, restaurante inexistente nem os erros do pagamento: usam as fontes, cores e botões novos.

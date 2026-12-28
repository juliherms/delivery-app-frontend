# feat 34: visual e acessibilidade do cardápio e da sacola

Issue: #69

## Problema e resultado

As telas funcionam, mas precisam corresponder ao mockup e ser usáveis no celular, pelo teclado e com leitor de tela.

Plano: `docs/specs/10-cardapio-publico.md`. Tela: `Cardapio.dc.html`.

## User stories

115. Como visitante, vejo o cardápio com a identidade do Fominha.
116. Como visitante, uso o cardápio e a sacola pelo celular.
117. Como visitante, uso tudo só com teclado ou leitor de tela.

## Decisões e escopo

- Faixa do restaurante, aviso de fechado, atalhos, cartões de produto, painel da sacola e botões como no mockup; conteúdo até 1200px, com a sacola ao lado quando couber e abaixo quando não.
- A tela "Pagamento" usa o mesmo visual, sem mockup.
- "−" e "+" da sacola dizem de qual produto são; o campo de observação também.
- São anunciados: carregamento, falha, item adicionado, mudança de quantidade e remoção (com o total), e produtos retirados. Uma frase por ação.
- O foco não se perde: ao remover um item, vai para o próximo item ou para o título da sacola; no diálogo cancelado, volta ao botão.
- O atalho de categoria leva o foco ao título dela.
- Diferenças aceitas: sem "Meus pedidos", sem rua e bairro, cabeçalho por perfil, sacola vazia, avisos, diálogo de troca, telas de carregamento e falha.
- Fora: barra fixa "Ver sacola" no celular, que o mockup não desenha.

## Aceite

- [ ] Em 1280px, comparação com o mockup sem diferença fora das aceitas.
- [ ] Em 360px e 320px a página não rola de lado, inclusive com nomes longos sem espaços.
- [ ] Tudo funciona pelo teclado, com foco visível, e o foco não se perde ao remover um item.

## Verificação

- Testes de foco e de anúncio.
- Capturas em 1280, 810 e 360px contra o mockup, com os mesmos dados.
- Revisão humana: comparação visual e leitor de tela.

## Bloqueada por

feat 33 (#68).

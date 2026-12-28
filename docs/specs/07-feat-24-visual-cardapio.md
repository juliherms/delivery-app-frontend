# feat 24: visual e acessibilidade do cardápio

Issue: #46

## Problema e resultado

A tela funciona, mas precisa corresponder ao mockup e ser usável no celular, pelo teclado e com leitor de tela.

Plano: `docs/specs/07-cardapio.md`. Tela: `RestCardapio.dc.html`.

## User stories

75. Como dono, vejo o cardápio com a identidade do Fominha.
76. Como dono, mantenho o cardápio pelo celular.
77. Como dono, mantenho o cardápio só com teclado ou leitor de tela.

## Decisões e escopo

- Cabeçalho e botões, cartões, categoria selecionada, tabela, marcadores de disponibilidade, formulários e aviso como no mockup.
- Em tela estreita os cartões ficam um sob o outro; a tabela rola dentro do próprio cartão, como no mockup, e a página não rola de lado.
- A categoria selecionada é identificada também para o leitor de tela, não só pela cor.
- Abrir um formulário leva o foco a ele; fechar devolve o foco ao botão que o abriu. Depois de apagar, o foco vai para um elemento que continua na tela.
- Diferenças aceitas: menu sem "Pedidos", logotipo sem link, confirmação ao apagar, formulário de categoria e telas vazias, que o mockup não desenha.

## Aceite

- [ ] Em 1280px, comparação com o mockup sem diferença fora das aceitas.
- [ ] Em 360px e 320px a página não rola de lado e não há texto sobreposto, inclusive com nomes longos; todas as ações da tabela são alcançáveis.
- [ ] Logo acima e logo abaixo de 800px, com barra de rolagem, o menu não fica cortado nem esticado.
- [ ] Tudo funciona pelo teclado, com foco visível, e o foco não se perde ao salvar, cancelar, apagar ou tentar de novo.
- [ ] Carregamento, falhas, salvamento, exclusão e a troca de categoria são anunciados.

## Verificação

- Testes de foco e de anúncio; capturas em 1280, 810 e 360px contra o mockup.
- Precisa de revisão humana: comparação visual e leitor de tela.

## Bloqueada por

feat 23 (#45).

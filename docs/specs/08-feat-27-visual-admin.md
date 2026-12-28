# feat 27: visual e acessibilidade da tela do Admin

Issue: #54

## Problema e resultado

A tela funciona, mas precisa corresponder ao mockup e ser usável no celular, pelo teclado e com leitor de tela.

Plano: `docs/specs/08-restaurantes-admin.md`. Tela: `AdminRestaurantes.dc.html`.

## User stories

88. Como Admin, vejo a tela com a identidade do Fominha.
89. Como Admin, uso a tela pelo celular.
90. Como Admin, uso a tela só com teclado ou leitor de tela.

## Decisões e escopo

- Menu, filtros, marcadores de status, botões (36px), tabela, nota e confirmação como no mockup.
- Em tela estreita a tabela rola dentro do cartão; a página não rola de lado.
- Cada botão de ação diz de qual restaurante é (nome acessível).
- Cancelar a confirmação devolve o foco ao botão. Depois de uma ação, o foco fica na linha; se ela saiu da lista, vai para o título.
- São anunciados: carregamento, falha, troca de filtro e de página (com a quantidade) e o resultado de cada ação.
- O aviso não encobre o controle focado.
- Diferenças aceitas: menu sem "Pedidos" e com "Sair", logotipo sem link, botões de paginação, ordem por nome, confirmação de reprovação e telas vazias.

## Aceite

- [ ] Em 1280px, comparação com o mockup sem diferença fora das aceitas.
- [ ] Em 360px e 320px a página não rola de lado, inclusive com nome longo sem espaços; todas as ações são alcançáveis.
- [ ] Logo acima e logo abaixo de 800px o menu não fica cortado nem esticado.
- [ ] Tudo funciona pelo teclado, com foco visível, e o foco não se perde depois de uma ação.

## Verificação

- Testes de foco e de anúncio. O jsdom não reproduz foco perdido por reordenação de linhas: conferir também no navegador.
- Capturas em 1280, 810 e 360px contra o mockup.
- Revisão humana: comparação visual e leitor de tela.

## Bloqueada por

feat 26 (#53).

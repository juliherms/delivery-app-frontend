# feat 30: visual e acessibilidade da lista pública

Issue: #61

## Problema e resultado

A tela funciona, mas precisa corresponder ao mockup e ser usável no celular, pelo teclado e com leitor de tela.

Plano: `docs/specs/09-restaurantes-publico.md`. Tela: `Restaurantes.dc.html`.

## User stories

100. Como visitante, vejo a página inicial com a identidade do Fominha.
101. Como visitante, uso a página pelo celular.
102. Como visitante, uso a página só com teclado ou leitor de tela.

## Decisões e escopo

- Cabeçalho, busca, cartões (grade de no mínimo 320px por coluna), marcadores e rodapé como no mockup; conteúdo até 1200px.
- Em telas menores que um cartão, a coluna encolhe: a página não rola de lado.
- A cor da inicial vem das seis do mockup e é sempre a mesma para o mesmo nome.
- Cartão fechado com opacidade 0,8, e não 0,72 como no mockup: a 0,72 o texto secundário fica abaixo do contraste mínimo de 4,5:1.
- A lista é lida como lista, com o nome de cada restaurante como título.
- São anunciados: carregamento, falha e a quantidade após cada busca ou troca de página.
- Depois de buscar, o foco fica onde está. Depois de trocar de página, fica no botão usado.
- Diferenças aceitas: sem "Meus pedidos", cartões sem clique e sem efeito de "hover", cabeçalho por perfil, telas de carregamento, falha e vazio, e a opacidade.

## Aceite

- [ ] Em 1280px, comparação com o mockup sem diferença fora das aceitas.
- [ ] Em 360px e 320px a página não rola de lado, inclusive com nome longo sem espaços.
- [ ] Tudo funciona pelo teclado, com foco visível.
- [ ] O texto do cartão fechado tem contraste de pelo menos 4,5:1.

## Verificação

- Testes de foco e de anúncio.
- Capturas em 1280, 810 e 360px contra o mockup, com os mesmos dados.
- Revisão humana: comparação visual e leitor de tela.

## Bloqueada por

feat 29 (#60).

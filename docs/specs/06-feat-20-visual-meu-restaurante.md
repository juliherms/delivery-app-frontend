# feat 20: visual e acessibilidade de Meu restaurante

Issue: #38

## Problema e resultado

A tela funciona, mas precisa corresponder ao mockup e ser usável no celular, pelo teclado e com leitor de tela.

Plano: `docs/specs/06-meu-restaurante.md`. Tela: `RestPainel.dc.html`.

## User stories

59. Como dono, vejo meu painel com a identidade do Fominha.
60. Como dono, uso o painel pelo celular.
61. Como dono, uso o painel só com teclado ou leitor de tela.

## Decisões e escopo

- Menu lateral, selos e avisos com as cores de cada situação, cartões, chave e lista de dados como no mockup.
- No celular o menu passa para cima do conteúdo, como o mockup faz ao faltar largura.
- Diferenças aceitas: menu só com "Meu restaurante" e "Sair", logotipo sem link, responsável sem nome e cartões sem link.

## Aceite

- [ ] Em 1280px, comparação com o mockup, nas três situações, sem diferença fora das aceitas.
- [ ] Em 360px e 320px não há rolagem horizontal nem texto sobreposto, inclusive com nome longo e email longo.
- [ ] Tudo funciona pelo teclado, com foco visível, e o foco não se perde ao tentar de novo nem ao mudar a chave.
- [ ] Carregamento, falhas e a mudança da abertura são anunciados pelo leitor de tela.

## Verificação

- Testes de foco e de anúncio; capturas em 1280px e 360px contra o mockup.
- Precisa de revisão humana: comparação visual e leitor de tela.

## Bloqueada por

feats 18 (#36) e 19 (#37).

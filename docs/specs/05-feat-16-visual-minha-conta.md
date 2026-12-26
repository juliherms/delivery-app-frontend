# feat 16: visual e acessibilidade de Minha conta

Issue: #29

## Problema e resultado

A tela funciona, mas precisa corresponder ao mockup e ser usável no celular, pelo teclado e com leitor de tela.

Plano: `docs/specs/05-minha-conta.md`. Tela: `MeusDados.dc.html`.

## User stories

47. Como cliente, vejo minha conta com a identidade do Fominha.
48. Como cliente, uso minha conta pelo celular.
49. Como cliente, uso minha conta só com teclado ou leitor de tela.

## Decisões e escopo

- Cabeçalho, coluna de até 880px, cartões, campos somente leitura com borda tracejada e fundo `#FBF4F1`, ícone no endereço e aviso de salvamento como no mockup.
- Diferenças aceitas: só o link "Minha conta", logotipo sem link e menu no nome. O espaçamento entre campos segue o mockup (a folga de 28px prevista antes não foi necessária).
- O aviso de salvamento só fecha pelo "OK" (ou ao salvar de novo e ao sair da tela): se sumisse sozinho, levaria o foco junto.
- Abaixo de 480px o recuo dos cartões cai de 32px para 20px.

## Aceite

- [ ] Em 1280px, comparação com o mockup sem diferença fora das aceitas.
- [ ] Em 360px e 320px não há rolagem horizontal nem texto sobreposto, inclusive com nome longo no cabeçalho.
- [ ] Tudo funciona só pelo teclado, inclusive o menu, com foco visível.
- [ ] No envio inválido o foco vai para o primeiro campo com erro.
- [ ] Carregamento, falha e salvamento são anunciados pelo leitor de tela.

## Verificação

- Testes de foco; capturas em 1280px e 360px contra o mockup.
- Precisa de revisão humana: comparação visual e leitor de tela.

## Bloqueada por

feat 15 (#28).

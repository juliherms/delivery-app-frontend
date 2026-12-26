# feat 4: fidelidade visual e acessibilidade do cadastro

Issue: #4

## Problema e resultado

A tela funciona, mas precisa corresponder ao mockup e ser usável no celular, pelo teclado e com leitor de tela.

Plano: `docs/specs/01-cadastro-restaurante.md`. Tela: `CadastroRestaurante.dc.html`.

## User stories

10. Como dono, vejo a tela conforme o design.
11. Como dono, faço o cadastro pelo celular.
12. Como dono, faço o cadastro só com teclado ou leitor de tela.

## Decisões e escopo

- Cores: primária `#A33A12`, hover `#8A300F`, fundo `#FFF8F6`, texto `#231917`, secundário `#53433F`, borda de campo `#85736E`, borda de cartão `#E6D7D2`, erro `#B3261E`.
- Conteúdo com 880px, cartões com raio 16px e padding 32px, botões com 44px de altura e raio 22px.
- Faltam os ícones do logotipo no cabeçalho e de informação no aviso de aprovação.
- Pequenas diferenças próprias do Angular Material são aceitas. O campo "Complemento" é um acréscimo ao mockup.

Fora do escopo: modo escuro e outras telas.

## Aceite

- [ ] Em 1280px, comparação lado a lado com o mockup sem diferença de cor, espaçamento ou ícone fora das aceitas acima.
- [ ] Em 360px não há rolagem horizontal.
- [ ] O formulário inteiro pode ser preenchido e enviado só pelo teclado, com foco visível.
- [ ] No envio inválido, o foco vai para o primeiro campo com erro.
- [ ] O aviso geral de erro e o cartão de sucesso são anunciados pelo leitor de tela.

## Verificação

- Capturas em 1280px e 360px comparadas ao mockup. Precisa de revisão humana.
- Teste do foco no primeiro erro. Verificação manual de teclado e leitor de tela.

## Bloqueada por

feat 3 (#3).

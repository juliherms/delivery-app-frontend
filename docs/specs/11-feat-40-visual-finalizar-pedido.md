# feat 40: visual e acessibilidade do finalizar pedido

Issue: #80

## Problema e resultado

As telas funcionam, mas precisam corresponder ao mockup e ser usáveis no celular, pelo teclado e com leitor de tela.

Plano: `docs/specs/11-finalizar-pedido.md`. Tela: `Checkout.dc.html`.

## User stories

126. Como cliente, finalizo pelo celular, só com teclado ou com leitor de tela.

## Decisões e escopo

- "Finalizar pedido" como no mockup, até 1200px, com o resumo ao lado quando couber e abaixo quando não.
- PIX, cartão, outro endereço e confirmação usam o mesmo visual, sem mockup.
- Erros, envio e status do PIX são anunciados; o foco não se perde.
- Diferença aceita: sem "Meus pedidos".

## Aceite

- [ ] Em 1280px, comparação com o mockup sem diferença fora das aceitas.
- [ ] Em 360px e 320px a página não rola de lado, inclusive com nomes e códigos longos.
- [ ] Tudo funciona pelo teclado, com foco visível.

## Verificação

Testes de foco e de anúncio; capturas em 1280, 810 e 360px contra o mockup; revisão humana com leitor de tela.

## Bloqueada por

feat 35 (#75), feat 36 (#76), feat 37 (#77), feat 38 (#78), feat 39 (#79).

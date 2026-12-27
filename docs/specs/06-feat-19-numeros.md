# feat 19: cartões de números

Issue: #37

## Problema e resultado

O dono não sabe quantos pedidos esperam aceite nem o tamanho do cardápio. Ao fim desta feat, vê os dois cartões.

Plano: `docs/specs/06-meu-restaurante.md`.

## User stories

57. Como dono, vejo quantos pedidos aguardam meu aceite.
58. Como dono, vejo quantas categorias e produtos meu cardápio tem.

## Decisões e escopo

- Dois cartões, sem link:
  - número e "pedidos aguardando aceite": `totalElements` dos pedidos `CONFIRMADO`;
  - `4 · 9` e "categorias · produtos no cardápio": quantidade de categorias e `totalElements` de produtos, inclusive indisponíveis.
- Singular quando for 1: "pedido aguardando aceite"; "categoria", "produto". Zero usa o plural.
- Aparecem em qualquer situação: um restaurante bloqueado ainda tem pedidos a aceitar.
- Os cartões carregam separados dos dados do restaurante. Enquanto não chega, ou se falhar, o número é "–" e o resto da tela funciona. No cartão do cardápio, se uma das duas contagens falhar, só ela vira "–". `401` encerra a sessão.
- Atualizam só ao abrir ou recarregar a tela.

## Aceite

- [ ] Com 25 pedidos confirmados, mostra 25 (o total, não o tamanho da página).
- [ ] Pedidos em outros status não contam.
- [ ] 0, 1 e 2 usam o texto certo.
- [ ] Falha numa contagem não esconde os dados nem a outra contagem.

## Verificação

- Testes pelo DOM com `HttpTestingController`, conferindo os parâmetros de cada chamada.
- Manual com a API no ar, criando categorias e produtos pela API.

## Bloqueada por

feat 17 (#35).

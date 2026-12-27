# feat 18: abrir e fechar para pedidos

Issue: #36

## Problema e resultado

O restaurante aprovado não tem como começar ou parar de receber pedidos. Ao fim desta feat, faz isso por uma chave na tela.

Plano: `docs/specs/06-meu-restaurante.md`.

## User stories

54. Como dono de restaurante ativo, abro e fecho para pedidos.
55. Como dono, entendo por que não posso abrir quando estou pendente ou bloqueado.
56. Como dono, sei quando a mudança não foi feita.

## Decisões e escopo

- Cartão "Receber pedidos", com a chave "Restaurante aberto" e o rótulo "Aberto" ou "Fechado" conforme `aberto`.
- Só funciona com `ATIVO`; nos outros, desativada e "Fechado".

| Situação | Texto do cartão |
|---|---|
| `PENDENTE_APROVACAO` | Só é possível abrir depois da aprovação. |
| `ATIVO` | Aberto: clientes podem pedir. Fechado: o cardápio continua visível, mas sem pedidos novos. |
| `BLOQUEADO` | Restaurante bloqueado não pode abrir. Quando reativado, ele volta fechado. |

- Mudar a chave envia `PATCH /restaurantes/me/abertura` com `{aberto}`. A tela passa a mostrar o que a API responder. Durante o envio não há segundo envio.
- `422`: a situação mudou no servidor. Busca os dados de novo, mostra a situação atual e avisa "Seu restaurante não pode abrir agora."
- `401`: como na feat 17. Outra falha: a chave volta ao estado anterior e aparece "Não foi possível alterar. Tente novamente."

## Aceite

- [ ] Abrir e fechar enviam o valor novo, e o rótulo acompanha a resposta.
- [ ] Pendente e bloqueado não enviam nada.
- [ ] Com `500`, a chave volta atrás e a falha é anunciada.
- [ ] Bloqueado pelo Admin com a tela aberta: ao tentar abrir, selo, aviso e chave passam a "Bloqueado".
- [ ] Recarregar mostra o estado salvo.

## Verificação

- Testes pelo DOM, incluindo a resposta `422` seguida da nova busca.
- Manual com a API no ar, bloqueando o restaurante com a tela aberta.

## Bloqueada por

feat 17 (#35).

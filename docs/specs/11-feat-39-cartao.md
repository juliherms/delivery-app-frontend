# feat 39: pagar com cartão de crédito

Issue: #79

## Problema e resultado

Cartão aparece como "Em breve". O cliente passa a pagar com ele.

Plano: `docs/specs/11-finalizar-pedido.md`. Tela: `Checkout.dc.html`.

## User stories

122. Como cliente, pago com cartão de crédito.

## Decisões e escopo

- A opção abre número (13 a 19 dígitos), validade (MM/AAAA, não vencida), CVV (3 ou 4) e titular (até 120); o `POST` leva `cartao`.
- Os dados nunca são guardados no navegador.
- Aprovado: confirmação com os 4 últimos dígitos e a bandeira.
- Recusado (`201` com pagamento `RECUSADO`): fica na tela com "Pagamento recusado. Tente outro cartão ou outra forma de pagamento.", sacola e formulário intactos. O pedido cancelado fica registrado na API.
- A conferência de envio sem resposta também reconhece a recusa, mas só depois de ler o pagamento `RECUSADO` no detalhe do pedido: um pedido aprovado e depois cancelado não é recusa. Sem mockup: segue o estilo da tela.

## Aceite

- [ ] Cartão com final `0000`: "Pagamento recusado", mesmos itens.
- [ ] Cartão vencido ou incompleto: erro no campo, nada é enviado.
- [ ] Nenhum dado do cartão aparece em `localStorage`, `sessionStorage` ou na URL.
- [ ] Trocar para dinheiro depois de uma recusa envia sem `cartao`.

## Verificação

Testes pelo DOM; manual com um cartão aprovado e um `0000`.

## Bloqueada por

feat 37 (#77).

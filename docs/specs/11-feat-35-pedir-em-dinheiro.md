# feat 35: pedir em dinheiro no endereço do cadastro

Issue: #75

## Problema e resultado

`/pagamento` não cria o pedido. Ao fim desta feat, o cliente confirma o pedido em dinheiro, no endereço do cadastro, e vê a confirmação.

Plano: `docs/specs/11-finalizar-pedido.md`. Tela: `Checkout.dc.html`.

## User stories

118. Como cliente, recebo o pedido no endereço do meu cadastro.
120. Como cliente, pago em dinheiro e digo para quanto preciso de troco.
123. Como cliente, vejo a confirmação do que pedi.

## Decisões e escopo

- `/pagamento` passa a se chamar "Finalizar pedido", com "Entregar em", "Pagamento" e o resumo. Acesso e consulta do cardápio seguem como na feat 33.
- "Endereço do cadastro", de `GET /clientes/me`. Se não carregar: mensagem e "Tentar novamente"; não dá para confirmar.
- "Dinheiro na entrega" marcado; PIX e cartão desativados com "Em breve".
- Troco: "Troco para (R$)" ou "Não preciso de troco", um dos dois obrigatório; a caixa desativa o campo; o valor é igual ou maior que o total.
- "Confirmar pedido · {total}" envia `POST /pedidos` sem `enderecoEntrega`, uma vez por vez. Abaixo: "O valor final usa os preços do cardápio no momento do envio e aparece no seu pedido."
- `/pedidos` passa a levar o token.
- No `201`: esvazia a sacola, sem acionar a volta à lista da sacola vazia, e vai para `/pedidos/{codigo}`.
- Confirmação, só para Cliente (visitante entra e volta): código, restaurante, status, itens, endereço, subtotal, taxa, total, forma e troco, e "Ver restaurantes". Os valores vêm de `GET /pedidos/{codigo}`; recarregar mantém. `404`: "Pedido não encontrado."
- Falha no envio: aviso genérico, com a sacola mantida. O tratamento completo é da feat 37.

## Aceite

- [ ] Total R$ 62,90: campo vazio e caixa desmarcada mostra erro e nada é enviado; troco 50,00 mostra "Precisa ser igual ou maior que o total (R$ 62,90)."; 62,90 é aceito.
- [ ] "Não preciso de troco" envia sem `trocoPara`.
- [ ] Depois do pedido, a sacola fica vazia e a confirmação sobrevive a recarregar.
- [ ] Se o preço mudar antes do envio, a confirmação mostra o total novo.
- [ ] Dois cliques seguidos geram um só `POST`.

## Verificação

Testes pelo DOM (corpo do `POST`, troco, envio único, confirmação); os da feat 33 que proíbem `/pedidos` mudam. Manual com a API e o Mailpit.

## Bloqueada por

Nenhuma.

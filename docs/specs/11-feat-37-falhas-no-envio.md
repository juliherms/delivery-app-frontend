# feat 37: pedido recusado e conexão caída

Issue: #77

## Problema e resultado

Quando o envio falha, o cliente precisa saber o que houve e não pode pedir duas vezes sem querer.

Plano: `docs/specs/11-finalizar-pedido.md`. Tela: `Checkout.dc.html`.

## User stories

124. Como cliente, sei o que aconteceu quando o pedido não é aceito.
125. Como cliente, não faço o mesmo pedido duas vezes quando a conexão falha.

## Decisões e escopo

- Produto indisponível ou apagado: reconsulta o cardápio, retira o produto, diz o nome, atualiza o total e espera nova confirmação.
- Restaurante fechado: avisa e mantém a sacola. Inexistente: descarta a sacola e avisa.
- Troco menor que o total: reconsulta o cardápio e mostra o erro no campo, com o total novo.
- `400`: erro no campo; sem campo, aviso no topo. `401`: login, com a sacola mantida, e volta.
- "Nada foi cobrado nem registrado." só quando a API recusou (`4xx`).
- Sem resposta ou `5xx`: procura em `GET /pedidos` um pedido do mesmo restaurante, forma e total, criado a partir do envio. Achou: segue como sucesso. Não achou: "Não foi possível enviar o pedido. Tente de novo." Conferência falhou: diz que não se sabe se foi registrado e oferece "Conferir de novo", sem liberar o envio.
- Limite conhecido: se o preço mudou e a resposta se perdeu, o pedido não é reconhecido e pode ser duplicado; um pedido igual de outra aba pode ser confundido. A solução é idempotência no backend.

## Aceite

- [ ] Lasanha indisponível: nenhum pedido; o nome é citado, ela sai, o total cai e é preciso clicar de novo.
- [ ] Conexão cai depois de a API criar o pedido: vai para a confirmação, com um só pedido.
- [ ] Conexão cai antes de chegar: "Tente de novo", com a sacola.
- [ ] Conferência também falha: o botão de confirmar não envia.

## Verificação

Testes pelo DOM com HTTP simulado; no navegador, produto indisponível, fechado e resposta do `POST` interrompida.

## Bloqueada por

feat 35 (#75).

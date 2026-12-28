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
- Só um `4xx` é recusa; um sucesso ilegível também é conferido. A conferência pendente sobrevive à recarga da página, na mesma aba.
- Limites conhecidos, que só a idempotência no backend resolve:
  - se o preço mudou e a resposta se perdeu, ou se o relógio do navegador está mais de 1 minuto adiantado, o pedido não é reconhecido e pode ser duplicado;
  - um pedido igual feito pouco antes pode ser tomado como o novo;
  - a conferência pode rodar antes de o servidor terminar de gravar;
  - outra aba não fica bloqueada, e só a última tentativa sem resposta é lembrada.

## Aceite

- [ ] Lasanha indisponível: nenhum pedido; o nome é citado, ela sai, o total cai e é preciso clicar de novo.
- [ ] Conexão cai depois de a API criar o pedido: vai para a confirmação, com um só pedido.
- [ ] Conexão cai antes de chegar: "Tente de novo", com a sacola.
- [ ] Conferência também falha: o botão de confirmar não envia.

## Verificação

Testes pelo DOM com HTTP simulado; no navegador, produto indisponível, fechado e resposta do `POST` interrompida.

## Bloqueada por

feat 35 (#75).

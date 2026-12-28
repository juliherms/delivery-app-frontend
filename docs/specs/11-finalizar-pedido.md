# Plano 11: finalizar pedido

Status: implementado (feats 35 a 40, #75 a #80). Verificação manual pendente (#88).

## Problema e resultado

`/pagamento` só mostra um resumo e diz que o pagamento não está disponível. O cliente passa a escolher onde receber e como pagar, confirmar o pedido e ver o resultado.

Referências:

- Tela: `docs/Cliente · Finalizar pedido-html.zip` (`Checkout.dc.html`)
- Contrato: `docs/openapi`; `POST /pedidos`, `GET /pedidos`, `GET /pedidos/{codigo}`, `GET /clientes/me`
- Plano 10 (cardápio e sacola); sessão em `docs/adr/0001-sessao-no-sessionstorage.md`

## User stories

118. Como cliente, recebo o pedido no endereço do meu cadastro.
119. Como cliente, informo outro endereço só para este pedido.
120. Como cliente, pago em dinheiro e digo para quanto preciso de troco.
121. Como cliente, pago com PIX e vejo quando o pagamento é aprovado.
122. Como cliente, pago com cartão de crédito.
123. Como cliente, vejo a confirmação do que pedi.
124. Como cliente, sei o que aconteceu quando o pedido não é aceito.
125. Como cliente, não faço o mesmo pedido duas vezes quando a conexão falha.
126. Como cliente, finalizo pelo celular, só com teclado ou com leitor de tela.

## Contrato

`POST /pedidos` (perfil Cliente):

```
{ restauranteCodigo, formaPagamento: DINHEIRO | PIX | CARTAO_CREDITO,
  itens: [{ produtoCodigo, quantidade, observacao? }],
  enderecoEntrega?: { logradouro, numero, complemento?, bairro, cidade, uf, cep },
  trocoPara?,                                  // só em dinheiro
  cartao?: { numero, validade, cvv, titular }  // só e sempre no cartão
}
```

- `201` com o pedido. Cartão recusado **também é `201`**, com pedido `CANCELADO` e pagamento `RECUSADO`.
- Sem `enderecoEntrega`, a API usa o endereço do cadastro.
- Preços e taxa são os do momento do envio; `total = subtotal + taxaEntrega`.
- `400` (`errors[].campo`, sem índice do item), `404` (restaurante ou produto que não existe mais), `422` (fechado, produto indisponível, troco menor que o total). O `422` de produto traz o código, não o nome, e só o primeiro.
- Erro `4xx` não registra nada. **Não há idempotência:** reenviar cria outro pedido.
- PIX: nasce `AGUARDANDO_PAGAMENTO`, com `pagamento.codigoPix` e `expiraEm` (15 min). No ambiente atual a aprovação é simulada em cerca de 10 s. Vencido, o pedido é cancelado.
- `GET /pedidos` lista do mais novo ao mais antigo, com restaurante, total, forma, status e `criadoEm`, sem itens.

## Decisões e escopo

### Tela

- Continua em `/pagamento`, com o título "Finalizar pedido" e o visual do mockup: "Entregar em", "Pagamento" e o resumo ao lado (abaixo quando não couber).
- Acesso, sessão vencida, sacola vazia, restaurante fechado, produtos retirados e falha ao carregar seguem como na feat 33.
- Botão "Confirmar pedido · {total}". Enquanto envia, não aceita novo acionamento.
- Abaixo dele: "O valor final usa os preços do cardápio no momento do envio e aparece no seu pedido." Não há conferência de preço antes do envio.
- `/pedidos` passa a levar o token, como as demais chamadas protegidas.

### Endereço

- "Endereço do cadastro", marcado por padrão, mostra rua, número, complemento, bairro, cidade e UF.
- "Outro endereço" abre os mesmos campos e validações dos cadastros. O pedido leva `enderecoEntrega`; o cadastro não muda.
- Se o endereço do cadastro não carregar: mensagem e "Tentar novamente"; não dá para confirmar.

### Pagamento

- Dinheiro na entrega é o padrão.
  - "Troco para (R$)" ou "Não preciso de troco": um dos dois é obrigatório. A caixa marcada desativa o campo.
  - O valor deve ser igual ou maior que o total: "Precisa ser igual ou maior que o total (R$ 62,90)."
- PIX não pede dados.
- Cartão pede número (13 a 19 dígitos), validade (MM/AAAA, não vencida), CVV (3 ou 4) e titular (até 120). Os dados nunca são guardados no navegador e se perdem ao sair da tela.
- PIX e cartão não têm desenho: usam o estilo das opções e dos campos do mockup. O chip "Em breve" vale só enquanto a feat da forma não chega.

### Depois do envio

- Pedido criado: a sacola é esvaziada e a pessoa vai para `/pedidos/{codigo}`. Esvaziar aqui não pode acionar a volta à lista que a tela atual faz com a sacola vazia.
- Cartão recusado: fica em "Finalizar pedido", com "Pagamento recusado. Tente outro cartão ou outra forma de pagamento.", a sacola e o formulário intactos. O pedido cancelado continua registrado na API.

### Confirmação (`/pedidos/{codigo}`)

- Só para Cliente; visitante entra e volta. Recarregar mantém a tela.
- Número (código do pedido), restaurante, status, itens, endereço, subtotal, taxa, total e forma de pagamento (troco; 4 últimos dígitos e bandeira) e "Ver restaurantes". Os valores são os da resposta, não os da sacola.
- PIX aguardando: código com "Copiar" e a hora em que vence; a tela consulta o pedido a cada 5 s até ele sair de `AGUARDANDO_PAGAMENTO`, e então mostra "Pagamento aprovado" ou "O PIX venceu e o pedido foi cancelado." A consulta para ao sair da tela. Sem QR code.
- Quem deixa o PIX vencer monta a sacola de novo.
- Pedido inexistente ou de outro cliente: "Pedido não encontrado."

### Quando o envio falha

| Situação | O que a tela faz |
|---|---|
| Produto indisponível ou que não existe mais | Reconsulta o cardápio, retira o produto, diz o nome, atualiza o total e espera nova confirmação. Sem sobrar item, mostra a sacola vazia |
| Restaurante fechado | Avisa e mantém a sacola |
| Restaurante que não existe mais | Descarta a sacola e avisa, como na feat 33 |
| Troco menor que o total (preço mudou) | Reconsulta o cardápio e mostra o erro no campo, com o total novo |
| `400` | Erro no campo correspondente; sem campo, aviso no topo |
| Sessão vencida (`401`) | Vai para o login, mantém a sacola e volta |
| Sem resposta ou `5xx` | Confere os pedidos antes de liberar o reenvio |

- Os avisos de erro aparecem no topo, como no mockup, e dizem "Nada foi cobrado nem registrado." só quando a API recusou (`4xx`).
- Conferência: procura em `GET /pedidos` um pedido do mesmo restaurante, forma e total, criado a partir do envio. Achou: segue como se a resposta tivesse chegado (inclusive o cartão recusado). Não achou: "Não foi possível enviar o pedido. Tente de novo." A conferência falhou: diz que não se sabe se o pedido foi registrado e oferece "Conferir de novo", sem liberar o envio.

### Fora do escopo

"Meus pedidos" (também no cabeçalho), acompanhamento, cancelamento, QR code, cartão salvo, busca de CEP, alterar o endereço do cadastro e mudanças no backend.

## Exemplos de aceite

Sacola: 1 Lasanha (R$ 42,00) e 2 Refrigerantes (R$ 6,50), taxa R$ 7,90, total R$ 62,90.

| Ação | Resultado esperado |
|---|---|
| Dinheiro, campo vazio, caixa desmarcada, confirmar | Erro no troco; nada é enviado |
| Troco 50,00 | Erro com o total; nada é enviado |
| Troco 62,90 | Aceito |
| "Não preciso de troco" | Envia sem `trocoPara` |
| Endereço do cadastro | Envia sem `enderecoEntrega` |
| Preço da Lasanha muda para R$ 45,00 antes de confirmar, sem troco | Pedido criado; a confirmação mostra R$ 65,90 |
| Lasanha fica indisponível antes de confirmar | Nenhum pedido; "Lasanha à bolonhesa" é citada e sai; total R$ 20,90; exige novo clique |
| Cartão com final `0000` | Fica na tela com "Pagamento recusado" e os mesmos itens |
| PIX confirmado | Sacola vazia; código com "Copiar"; "Pagamento aprovado" sem recarregar |
| Conexão cai depois de a API criar o pedido | Vai para a confirmação; existe um só pedido |
| Conexão cai antes de chegar à API | "Tente de novo"; a sacola continua |
| Dois cliques seguidos em "Confirmar pedido" | Um só `POST` |

## Feats

1. **feat 35** (#75): pedir em dinheiro, no endereço do cadastro, até a confirmação. PIX e cartão "Em breve".
2. **feat 36** (#76): outro endereço. Depende da 35.
3. **feat 37** (#77): pedido recusado pela API e conexão caída. Depende da 35.
4. **feat 38** (#78): PIX. Depende da 37.
5. **feat 39** (#79): cartão de crédito. Depende da 37.
6. **feat 40** (#80): visual, celular e acessibilidade. Depende das anteriores.

## Verificação

| Comportamento | Por onde | O que não pega |
|---|---|---|
| Corpo do `POST`, erros, conferência, consulta do PIX, um envio por vez | Testes pelo DOM com HTTP simulado | Divergência entre o simulado e a API |
| Dinheiro, PIX, cartão aprovado e `0000`, produto indisponível, fechado | Navegador com a API e o Mailpit | PIX vencido (15 min): só nos testes |
| Conexão caída | Navegador, interrompendo a resposta do `POST` | Lentidão real de rede |
| Teclado, foco e anúncios (erros, envio, status do PIX) | Testes e navegador | Leitor de tela: revisão humana |
| 1280, 810, 360 e 320px | Capturas contra o mockup, com os mesmos dados | Julgamento visual: revisão humana |

A feat 33 tem o aceite "Nenhuma chamada a `/pedidos` é feita": os testes dela mudam na feat 35.

## Pontos em aberto

- **Conferência por total (feat 37):** se o preço mudou entre abrir a tela e enviar, e a resposta se perdeu, o pedido não é reconhecido e a tela libera o reenvio, com risco de duplicar. Um pedido igual feito em outra aba também pode ser confundido. A solução segura é idempotência no backend (`docs/adr/0003-pedido-duplicado-sem-idempotencia.md`).

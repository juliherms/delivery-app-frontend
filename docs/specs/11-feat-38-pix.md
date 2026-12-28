# feat 38: pagar com PIX

Issue: #78

## Problema e resultado

PIX aparece como "Em breve". O cliente passa a pagar com ele.

Plano: `docs/specs/11-finalizar-pedido.md`. Tela: `Checkout.dc.html`.

## User stories

121. Como cliente, pago com PIX e vejo quando o pagamento é aprovado.

## Decisões e escopo

- A opção PIX é habilitada e não pede dados.
- Pedido criado: esvazia a sacola e vai para a confirmação.
- Aguardando: código PIX com "Copiar" e a hora em que vence; consulta o pedido a cada 5 s até sair de `AGUARDANDO_PAGAMENTO`, e mostra "Pagamento aprovado" ou "O PIX venceu e o pedido foi cancelado." A consulta para ao sair da tela. Sem QR code.
- Quem deixa o PIX vencer monta a sacola de novo. Sem mockup: segue o estilo da tela.

## Aceite

- [ ] O status muda para aprovado sem recarregar, e as consultas param.
- [ ] PIX vencido mostra o cancelamento.
- [ ] Recarregar a confirmação mantém o código e retoma a consulta.

## Verificação

Testes pelo DOM com relógio simulado (o único jeito de conferir o vencimento); manual com a aprovação simulada da API (cerca de 10 s).

## Bloqueada por

feat 37 (#77).

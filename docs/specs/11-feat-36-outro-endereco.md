# feat 36: entregar em outro endereço

Issue: #76

## Problema e resultado

O pedido só sai para o endereço do cadastro. O cliente passa a informar outro, só para aquele pedido.

Plano: `docs/specs/11-finalizar-pedido.md`. Tela: `Checkout.dc.html`.

## User stories

119. Como cliente, informo outro endereço só para este pedido.

## Decisões e escopo

- "Outro endereço: só para este pedido. Seu cadastro não muda." abre os mesmos campos e validações dos cadastros.
- O `POST` leva `enderecoEntrega`; os erros `enderecoEntrega.*` da API aparecem no campo.

## Aceite

- [ ] Com "Endereço do cadastro", o `POST` não leva `enderecoEntrega`.
- [ ] Campo obrigatório vazio em "Outro endereço" mostra erro, foca o primeiro e nada é enviado.
- [ ] Voltar para "Endereço do cadastro" não deixa os campos bloquearem o envio.
- [ ] A confirmação mostra o endereço informado, e o cadastro não muda.

## Verificação

Testes pelo DOM; manual conferindo "Minha conta" depois do pedido.

## Bloqueada por

feat 35 (#75).

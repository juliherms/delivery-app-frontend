# feat 33: ir para pagamento exige login

Issue: #68

## Problema e resultado

A sacola não leva a lugar nenhum. Ao fim desta feat, "Ir para pagamento" pede o login só nessa hora e chega a uma tela com o resumo. O pedido ainda não é criado.

Plano: `docs/specs/10-cardapio-publico.md`. Tela: `Cardapio.dc.html`. A tela de pagamento não tem desenho.

## User stories

112. Como visitante, só preciso entrar quando clico em "Ir para pagamento".
113. Como visitante sem conta, crio a conta e sigo para o pagamento com a sacola.
114. Como cliente, vejo o resumo do que vou pedir.

## Decisões e escopo

- Botão "Ir para pagamento" no fim da sacola; com o restaurante fechado, "Restaurante fechado", desativado.
- Rota `/pagamento`, para o perfil Cliente.
  - Visitante vai para `/entrar` e, ao entrar, volta para `/pagamento`, com a senha e o código.
  - O destino sobrevive ao cadastro feito no meio do caminho, na mesma aba, e é esquecido ao entrar ou ao abrir a lista ou um cardápio. Sem destino, o login continua como hoje.
  - Entregador vê "Para pedir, entre com uma conta de cliente." e "Sair", que aqui apaga a sacola como qualquer "Sair".
  - Restaurante e Admin vão para a própria área.
  - Sacola vazia leva a `/`.
- Tela provisória: "Pagamento", nome do restaurante, itens com quantidade, observação e valor, subtotal, taxa, total, "O pagamento ainda não está disponível." e "← Voltar ao cardápio".
- A tela reconsulta o cardápio e aplica as mesmas regras de atualização da sacola. Fechado: avisa que não é possível pedir agora. Falha na consulta: mensagem e "Tentar novamente".
- A sessão vencida segue a regra das telas protegidas: vai para `/entrar`, com o destino lembrado e a sacola mantida.
- Fora: criar o pedido, endereço de entrega, formas de pagamento.

## Aceite

- [ ] Adicionar, mudar e remover itens nunca pede login.
- [ ] Visitante clica em "Ir para pagamento", entra como cliente e cai em `/pagamento` com os mesmos itens.
- [ ] O mesmo, criando a conta antes de entrar.
- [ ] Cliente logado vai direto, sem passar pelo login.
- [ ] Clicar em "Ir para pagamento", voltar à lista e depois entrar pelo "Entrar" leva à lista, não ao pagamento.
- [ ] Nenhuma chamada a `/pedidos` é feita.

## Verificação

- Testes pelo DOM: redirecionamentos por perfil, destino após senha e código, sacola vazia. Não pegam o email do código.
- Manual com a API e o Mailpit: cadastro, código e volta ao pagamento.

## Bloqueada por

feat 32 (#67).

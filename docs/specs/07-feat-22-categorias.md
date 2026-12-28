# feat 22: criar, editar e apagar categoria

Issue: #44

## Problema e resultado

Sem categorias não há onde colocar produtos. Ao fim desta feat, o restaurante mantém as categorias pela tela.

Plano: `docs/specs/07-cardapio.md`.

## User stories

66. Como dono, crio uma categoria e escolho sua ordem de exibição.
67. Como dono, renomeio e reordeno uma categoria.
68. Como dono, apago uma categoria vazia, com confirmação.
69. Como dono, entendo por que uma categoria não pôde ser salva ou apagada.

## Decisões e escopo

- "Nova categoria" e o lápis de cada categoria abrem o cartão "Nova categoria" ou "Editar categoria", abaixo das listas, com "Nome", "Ordem de exibição" (opcional), "Cancelar", fechar e "Salvar categoria".
- Validação: nome obrigatório, até 100 caracteres; ordem vazia ou inteiro a partir de 0.
- Salvar com sucesso fecha o formulário, busca o cardápio de novo e seleciona a categoria salva. Durante o envio não há segundo envio.
- `409`: no campo "Nome", "Já existe uma categoria com esse nome." `400` com `errors`: mensagem no campo correspondente. Outra falha: "Não foi possível salvar. Tente novamente.", com o que foi digitado preservado.
- A lixeira pede confirmação: "Apagar “{nome}”?", "Essa ação não pode ser desfeita.", "Cancelar" e "Apagar".
- `422` ao apagar: "Não dá para apagar “{nome}”: a categoria ainda tem produtos.", com "OK", sem sumir sozinho. O cardápio é buscado de novo.
- `404` ao salvar ou apagar: "Esse item não existe mais.", e o cardápio é buscado de novo.
- Apagada a categoria selecionada, a primeira passa a ser a selecionada. `401` como na feat 21.

## Aceite

- [ ] Criar "Bebidas" sem ordem a coloca depois das numeradas, já selecionada.
- [ ] Apagar a ordem de uma categoria na edição a deixa sem ordem.
- [ ] Criar "bebidas" existindo "Bebidas" mostra o erro no nome e mantém o formulário.
- [ ] Cancelar na confirmação não envia `DELETE`.
- [ ] Apagar categoria com produtos mostra a mensagem do `422` e ela continua na lista.
- [ ] Abrir um formulário com outro aberto deixa só o novo.

## Verificação

- Testes pelo DOM, incluindo o corpo de cada requisição, o `409`, o `422` e o cancelamento.
- Manual com a API no ar.

## Bloqueada por

feat 21 (#43).

# feat 23: criar, editar e apagar produto

Issue: #45

## Problema e resultado

O restaurante precisa manter os produtos e tirar de venda o que acabou. Ao fim desta feat, faz isso pela tela.

Plano: `docs/specs/07-cardapio.md`. Tela: `RestCardapio.dc.html`.

## User stories

70. Como dono, crio um produto em uma categoria.
71. Como dono, edito um produto e posso movê-lo de categoria.
72. Como dono, marco um produto como indisponível para ocultá-lo dos clientes.
73. Como dono, apago um produto, com confirmação.
74. Como dono, entendo por que um produto não pôde ser salvo.

## Decisões e escopo

- "Novo produto" e o lápis da linha abrem o cartão "Novo produto" ou "Editar produto": "Categoria", "Nome", "Preço (R$)" (ajuda "Maior que zero."), "Descrição" com contador "n / 500", "Disponível para pedidos", "Cancelar", fechar e "Salvar produto".
- No produto novo, a categoria selecionada vem escolhida e "Disponível" vem marcado. Sem categorias, "Novo produto" fica desativado, com o motivo visível: "Crie uma categoria antes de cadastrar produtos."
- Preço digitado no formato brasileiro, como a taxa de entrega (`shared/moeda.ts`): "44,00" e "1.234,56" valem; "1.000" não. Entre 0,01 e 99.999.999,99.
- Envia sempre `disponivel`. Descrição vazia vai sem valor.
- Salvar com sucesso fecha o formulário, busca o cardápio de novo e seleciona a categoria do produto. Durante o envio não há segundo envio.
- `409`: no campo "Nome", "Já existe um produto com esse nome em {categoria}." `400` com `errors`: mensagem no campo. Outra falha: "Não foi possível salvar. Tente novamente.", com o que foi digitado preservado.
- A lixeira pede confirmação, como na feat 22.
- `404`: "Esse item não existe mais.", e o cardápio é buscado de novo. `401` como na feat 21.

## Aceite

- [ ] Criar "Lasanha" por "44,00" envia `preco: 44` e ela aparece na tabela com "R$ 44,00".
- [ ] "0", "1.000" e texto no preço não enviam nada.
- [ ] Editar só o preço de um produto indisponível o mantém indisponível.
- [ ] Mover um produto para outra categoria atualiza as duas contagens e mostra a categoria de destino.
- [ ] O mesmo nome em outra categoria é aceito; na mesma, o erro aparece no nome.
- [ ] Indisponível some do cardápio público (`GET /restaurantes/{codigo}/cardapio`) e continua nesta tela.
- [ ] Cancelar na confirmação não envia `DELETE`.

## Verificação

- Testes pelo DOM, incluindo o corpo das requisições e os valores de preço nos limites.
- Manual com a API no ar, conferindo o cardápio público de um restaurante ativo.

## Bloqueada por

feat 22 (#44).

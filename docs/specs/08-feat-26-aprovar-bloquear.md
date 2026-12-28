# feat 26: aprovar, reprovar, bloquear e reativar

Issue: #53

## Problema e resultado

O Admin vê os restaurantes mas não decide nada. Ao fim desta feat, muda a situação deles pela tela.

Plano: `docs/specs/08-restaurantes-admin.md`.

## User stories

83. Como Admin, aprovo um restaurante pendente.
84. Como Admin, reprovo um pendente, com confirmação.
85. Como Admin, bloqueio um restaurante ativo, com confirmação.
86. Como Admin, reativo um restaurante bloqueado.
87. Como Admin, entendo por que uma ação não foi feita.

## Decisões e escopo

- Coluna "Ações": pendente tem "Reprovar" e "Aprovar"; ativo, "Bloquear"; bloqueado, "Reativar".
- "Aprovar" e "Reativar" enviam `{"status":"ATIVO"}` de imediato. "Reprovar" e "Bloquear" enviam `{"status":"BLOQUEADO"}` após confirmação.
- Confirmação de bloqueio: "Bloquear {nome}?" / "O restaurante sai da lista pública e é fechado na hora. Pedidos já recebidos continuam e podem ser preparados; só pedidos novos ficam impedidos." / "Cancelar" e "Bloquear".
- Confirmação de reprovação: "Reprovar {nome}?" / "O restaurante fica bloqueado e não aparece para os clientes. Ele não volta para pendente." / "Cancelar" e "Reprovar".
- Abaixo da tabela: "Reprovar deixa o restaurante bloqueado. Nenhum restaurante volta para pendente. Reativar não reabre: o dono abre de novo."
- Depois de cada ação, lista e contagens são buscadas de novo. Se a página atual ficar vazia e houver anterior, volta uma.
- Enquanto uma ação não responde, o mesmo restaurante não recebe outro envio; os outros continuam utilizáveis.
- `409`: "Esse restaurante já mudou de situação." `404`: "Esse restaurante não existe mais." Ambos atualizam a lista. Outra falha: "Não foi possível alterar. Tente novamente.". O aviso fica até o "OK". `401` encerra a sessão.

## Aceite

- [ ] Em "Pendentes", aprovar envia `ATIVO` sem diálogo; a linha sai e as contagens mudam.
- [ ] "Reprovar" e "Bloquear" não enviam nada até a confirmação; cancelar não envia.
- [ ] Reativar um bloqueado o mostra como "Ativo · fechado".
- [ ] Dois cliques em "Aprovar" antes da resposta enviam um único `PATCH`.
- [ ] Aprovar o único pendente da página 2 mostra a página 1.
- [ ] Com `409`, aparece o aviso e a lista reflete a situação atual.

## Verificação

- Testes pelo DOM, incluindo o corpo de cada `PATCH`, o cancelamento, o `409` e o envio único.
- Manual com a API no ar: conferir que o aprovado aparece em `GET /restaurantes` e o bloqueado some, e que o dono vê a situação em "Meu restaurante".

## Bloqueada por

feat 25 (#52).

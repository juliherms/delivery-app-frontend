# feat 15: alterar nome e telefone

Issue: #28

## Problema e resultado

O cliente vê os dados mas não corrige o nome nem o telefone. Ao fim desta feat, altera os dois e salva.

Plano: `docs/specs/05-minha-conta.md`.

## User stories

44. Como cliente, altero meu nome e telefone e salvo.
45. Como cliente, desfaço o que digitei antes de salvar.
46. Como cliente, vejo no campo o que está errado.

## Decisões e escopo

| Rótulo | Campo | Regra | Mensagem |
|---|---|---|---|
| Nome completo | `nome` | obrigatório, até 120 | Campo obrigatório. |
| Telefone | `telefone` | máscara, 10 ou 11 dígitos, como no cadastro | Informe o telefone com DDD. |

- "Salvar alterações" envia `PUT /api/v1/clientes/me` com exatamente `nome` (sem espaços nas pontas) e `telefone` (formatado). Não envia duas vezes.
- "Descartar" volta aos últimos valores salvos e limpa os erros.
- `200`: aviso "Dados atualizados." com "OK", e o nome do cabeçalho passa a ser o salvo.
- `400`: erro da API no campo. `401`: como na feat 14. Outra falha: "Não foi possível salvar. Tente novamente.", mantendo o que foi digitado.
- Um telefone guardado fora do formato aparece como veio, e salvar pede a correção. Um texto com 10 ou 11 dígitos em outro formato (ex.: `+1 555 123 4567`) é mostrado hoje como telefone brasileiro: a edição não pode gravá-lo reformatado sem a pessoa alterar o campo.

## Aceite

- [ ] Nome e telefone novos são enviados sozinhos no corpo e continuam na tela depois do `200`.
- [ ] Telefone sem DDD não é enviado.
- [ ] "Descartar" depois de um salvamento volta ao valor salvo, não ao carregado no início.
- [ ] `500` mostra a falha e não perde o digitado.
- [ ] Recarregar a página mostra os valores salvos.

## Verificação

- Testes pelo DOM com `HttpTestingController`. Não pega o contrato real.
- Manual com a API no ar e um cliente descartável.

## Bloqueada por

feat 14 (#27).

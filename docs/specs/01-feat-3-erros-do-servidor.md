# feat 3: erros da API no cadastro de restaurante

Issue: #3

## Problema e resultado

Quando a API recusa o cadastro ou está fora do ar, a tela hoje não diz nada. Ao fim desta feat, o dono sabe o que corrigir sem perder o que digitou.

Plano: `docs/specs/01-cadastro-restaurante.md`. Erros no formato Problem Details (RFC 7807).

## User stories

7. Como dono, vejo que o CNPJ ou o email já está cadastrado, no campo certo.
8. Como dono, vejo os erros de validação da API nos campos.
9. Como dono, sou avisado quando o cadastro falha por outro motivo e posso tentar de novo.

## Decisões e escopo

| Resposta | Comportamento |
|---|---|
| `400` com `errors[]` | Cada item marca o campo de `errors[].campo` (ex.: `endereco.cep`) com a `mensagem` |
| `400` com `campo` sem correspondência na tela, ou sem `errors[]` | Aviso geral com a `mensagem` ou o `detail` |
| `409`, `detail` "CNPJ já cadastrado." | No CNPJ: "Este CNPJ já está cadastrado." |
| `409`, `detail` "Email já cadastrado." | No Email: "Este email já está cadastrado." |
| Outro `409`, `5xx` ou falha de rede | Aviso geral: "Não foi possível concluir o cadastro. Tente novamente." |

O erro do servidor some quando o campo é editado. Os dados, inclusive a senha, continuam preenchidos, e o botão volta a funcionar. Senha não vai para log nem armazenamento.

Risco aceito: identificar o `409` depende do texto de `detail`. Um código de erro estável no `delivery-app-api` resolveria.

## Aceite

- [ ] Repetir um CNPJ marca só o campo CNPJ.
- [ ] Repetir um email marca só o campo Email.
- [ ] `400` com `endereco.cep` marca o CEP.
- [ ] `409` com outro `detail` mostra o aviso geral, sem marcar CNPJ nem Email.
- [ ] Com a API parada aparece o aviso geral e os campos continuam preenchidos.
- [ ] Editar o campo marcado remove o erro e permite reenviar.

## Verificação

- Testes com `HttpTestingController` para cada linha da tabela. Não pega mudança de texto no backend.
- Manual com a API real: repetir CNPJ e email, e parar a API.

## Bloqueada por

feat 2 (#2).

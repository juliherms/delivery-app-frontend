# feat 6: cadastro de entregador de ponta a ponta

Issue: #10

## Problema e resultado

Quem quer entregar não tem como se cadastrar pela web. Ao fim desta feat, preenche a tela em `/entregadores/cadastro`, envia, e o cadastro é criado por `POST /api/v1/entregadores`, **pendente de aprovação**.

Plano: `docs/specs/02-cadastro-entregador.md`.

## User stories

15. Como futuro entregador, informo nome, email, senha, CPF e veículo e envio o cadastro.
16. Como futuro entregador, vejo no campo o que está errado, antes e depois de enviar.
17. Como futuro entregador, vejo que o cadastro foi recebido e está pendente de aprovação.

## Decisões e escopo

| Rótulo | Campo | Regra | Mensagem |
|---|---|---|---|
| Nome completo | `nome` | obrigatório, até 120 | Campo obrigatório. |
| Email | `email` | obrigatório, formato, até 180 | Informe um email válido. |
| Senha | `senha` | 8 a 72 | A senha deve ter de 8 a 72 caracteres. |
| CPF | `cpf` | máscara `000.000.000-00`, dígitos verificadores, não todos iguais | CPF inválido. |
| Veículo | `veiculo` | escolha entre Moto, Bicicleta e Carro | Selecione o veículo. |

- Campo obrigatório vazio mostra "Campo obrigatório.", exceto Veículo.
- Textos de ajuda: Email "Um email só pode ter um tipo de conta."; Senha "Pelo menos 8 caracteres."
- Textos sem espaços nas pontas; a senha vai como digitada.
- `409` com `detail` "CPF já cadastrado." marca o CPF com "Este CPF já está cadastrado."; "Email já cadastrado." marca o Email com "Este email já está cadastrado.". Demais erros como na feat 3.
- `201`: cartão com selo "Pendente de aprovação", título "Cadastro recebido", o texto "{nome}, seu cadastro foi recebido. Você já pode entrar com email e senha; o Admin ainda vai conferir seus dados." e o botão "Entrar".
- "Cancelar", "Entrar" e o botão do cartão levam a `/entrar`, que passa a ter link para os dois cadastros. Caminhos desconhecidos continuam indo para o cadastro de restaurante.

Fora do escopo: painel "Depois de enviar" e fidelidade visual (feat 7), login.

## Aceite

- [ ] Dados válidos enviam exatamente `nome`, `email`, `senha`, `cpf` e `veiculo` e, com `201`, mostram o cartão.
- [ ] CPF `529.982.247-25` é aceito; `529.982.247-24` e `111.111.111-11` mostram "CPF inválido." sem requisição.
- [ ] CPF `52998224725` colado vira `529.982.247-25`.
- [ ] Sem escolher o veículo, nada é enviado, mesmo com o resto válido.
- [ ] Repetir o CPF marca só o CPF; repetir o email, inclusive o de um restaurante, marca só o Email.
- [ ] Com a API fora do ar aparece o aviso geral e nada se perde.

## Verificação

- Testes pelo DOM com `HttpTestingController`: corpo, validações e cada resposta. Não pega o contrato real.
- Manual com a API no ar e dados descartáveis.

## Bloqueada por

feat 5 (#9).

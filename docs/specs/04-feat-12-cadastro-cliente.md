# feat 12: cadastro de cliente de ponta a ponta

Issue: #22

## Problema e resultado

Quem quer pedir não tem como criar conta pela web. Ao fim desta feat, preenche a tela em `/clientes/cadastro`, envia, a conta é criada por `POST /api/v1/clientes` e a pessoa consegue entrar.

Plano: `docs/specs/04-cadastro-cliente.md`.

## User stories

33. Como futuro cliente, informo meus dados e o endereço de entrega e crio a conta.
34. Como futuro cliente, vejo no campo o que está errado, antes e depois de enviar.
35. Como quem já tem conta, sou avisado e vou direto para o login.
36. Como visitante da tela de entrada, chego ao cadastro de cliente por um link.

## Decisões e escopo

Seção "Dados pessoais":

| Rótulo | Campo | Regra | Mensagem |
|---|---|---|---|
| Nome completo | `nome` | obrigatório, até 120 | Campo obrigatório. |
| Email | `email` | obrigatório, formato, até 180 | Informe um email válido. |
| Telefone | `telefone` | máscara, 10 ou 11 dígitos | Informe o telefone com DDD. |
| CPF | `cpf` | máscara `000.000.000-00`, dígitos verificadores, não todos iguais | CPF inválido. |
| Senha | `senha` | 8 a 72 | A senha deve ter de 8 a 72 caracteres. |

- Seção "Endereço de entrega": o bloco da feat 11.
- Campo obrigatório vazio mostra "Campo obrigatório.", exceto UF ("Selecione a UF.").
- Telefone: `(85) 3222-1234` com 10 dígitos e `(85) 99876-5432` com 11; vai para a API formatado.
- Textos de ajuda: Email "Usado para entrar. Não pode ser trocado depois."; Senha "Pelo menos 8 caracteres."
- Textos da tela: título "Criar conta de cliente"; "Com a conta você faz pedidos e acompanha o status de cada um."; sob o endereço, "É o endereço usado nos pedidos, a menos que você escolha outro na hora de pedir."
- Textos sem espaços nas pontas; a senha vai como digitada.

**Respostas**

- `201`: cartão com título "Conta criada", o texto "{nome}, sua conta foi criada. No primeiro acesso, depois de email e senha, você recebe um código por email." e o botão "Entrar".
- `409` "Email já cadastrado.": aviso no topo, "Já existe uma conta com este email. Se for você, entre por aqui.", com "entre por aqui" levando a `/entrar`. O foco vai para o aviso, e o que foi digitado permanece. O aviso some no envio seguinte.
- `409` "CPF já cadastrado.": erro no campo CPF, "Este CPF já está cadastrado.". A feat 13 acrescenta o aviso no topo.
- Demais erros como nos outros cadastros.

**Navegação**

- "Já tem conta? Entrar", "Cancelar" e o botão do cartão levam a `/entrar`.
- `/entrar` ganha "Criar conta de cliente", acima dos outros dois links.

Fora do escopo: fidelidade visual (feat 13), login automático, consulta de CEP.

## Aceite

- [ ] Dados válidos enviam exatamente `nome`, `email`, `senha`, `cpf`, `telefone` e `endereco`; com `201` mostram o cartão.
- [ ] Telefone `9987-6543`, sem DDD, mostra "Informe o telefone com DDD." sem requisição; `85998765432` colado vira `(85) 99876-5432`.
- [ ] CPF `529.982.247-24` mostra "CPF inválido." sem requisição.
- [ ] Email de um restaurante já cadastrado mostra o aviso no topo, não marca o CPF e não cria nada.
- [ ] CPF repetido marca só o CPF.
- [ ] Com a API fora do ar aparece o aviso geral e nada se perde.
- [ ] A conta recém-criada entra pelo login, com o código de acesso.

## Verificação

- Testes pelo DOM com `HttpTestingController`: corpo, validações e cada resposta. Não pega o contrato real.
- Manual com a API no ar, dados descartáveis e o código lido no Mailpit (porta 8025).

## Bloqueada por

feat 11 (#21).

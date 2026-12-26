# feat 8: login com senha, sessão e página inicial

Issue: #15

## Problema e resultado

`/entrar` é uma página provisória: ninguém consegue entrar. Ao fim desta feat, restaurante, entregador e Admin entram com email e senha, veem a página inicial e podem sair.

Plano: `docs/specs/03-login.md`.

## User stories

21. Como restaurante, entregador ou Admin, entro com meu email e senha.
22. Como usuário, sei quando o email ou a senha estão errados.
23. Como usuário que entrou, continuo dentro ao recarregar a página e posso sair.
24. Como usuário cuja sessão venceu, sou avisado e entro de novo.

## Decisões e escopo

**Formulário** (cartão "Entrar", com os links "Cadastrar meu restaurante" e "Quero ser entregador"):

| Campo | Regra | Mensagem |
|---|---|---|
| Email | obrigatório e com formato válido; enviado sem espaços nas pontas | Campo obrigatório. / Informe um email válido. |
| Senha | obrigatória, sem regra de tamanho; vai como digitada | Campo obrigatório. |

**Erros do envio** (aviso no cartão; o que foi digitado permanece):

- `401`: "Email ou senha inválidos."
- Qualquer outra falha: "Não foi possível entrar. Tente novamente."
- Um novo envio apaga o aviso anterior. Não há envio duplicado enquanto um está em andamento.

**Resposta de cliente** (`desafio`): até a feat 9, mostrar "O acesso de clientes ainda não está disponível." e não criar sessão.

**Sessão**

- Guardar em `sessionStorage` o token e o instante de vencimento (agora + `expiresIn`).
- Email e perfil vêm do token. Token ilegível, sem perfil conhecido ou vencido conta como sem sessão.
- O frontend não valida a assinatura; quem protege os dados é a API.

**Rotas**

- `/inicio` exige sessão; sem ela, vai para `/entrar`.
- `/entrar` com sessão válida vai para `/inicio`.
- Caminhos desconhecidos vão para `/entrar`.
- Quando a sessão vence com a pessoa em `/inicio`, ou ao abrir com sessão vencida, vai para `/entrar` com o aviso "Sua sessão expirou."

**Página inicial:** o email, o perfil (Cliente, Restaurante, Entregador ou Admin) e o botão "Sair", que apaga a sessão e vai para `/entrar`.

Fora do escopo: etapa do código (feat 9), fidelidade ao mockup (feat 10).

## Aceite

- [ ] Login válido de entregador envia exatamente `email` e `senha` e leva a `/inicio` com o email e "Entregador".
- [ ] Senha errada e email inexistente mostram o mesmo aviso e mantêm os campos.
- [ ] Recarregar `/inicio` mantém a sessão; abrir `/inicio` em outra aba nova pede login.
- [ ] "Sair" apaga a sessão; depois disso `/inicio` leva a `/entrar`.
- [ ] Passado o `expiresIn` com a página aberta, a pessoa vai para `/entrar` e vê "Sua sessão expirou."
- [ ] Um valor adulterado no `sessionStorage` não quebra a página: ela se comporta como sem sessão.
- [ ] Senha de 3 caracteres é enviada (a API decide), sem erro de tamanho.

## Verificação

- Testes pelo DOM e pelo roteador com `HttpTestingController` e relógio falso. Não pega o contrato real nem o formato real do token.
- Manual com a API no ar (porta 8080) e dados descartáveis, incluindo o Admin do ambiente local.

## Bloqueada por

Nenhuma.

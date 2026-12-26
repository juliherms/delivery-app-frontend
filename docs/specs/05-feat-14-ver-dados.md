# feat 14: o cliente entra e vê seus dados

Issue: #27

## Problema e resultado

Depois de entrar, o cliente vê só a página provisória. Ao fim desta feat, ele cai em `/minha-conta` e vê seus dados e o endereço de entrega.

Plano: `docs/specs/05-minha-conta.md`.

## User stories

40. Como cliente, ao entrar chego à minha conta.
41. Como cliente, vejo meu nome, telefone, email, CPF e endereço de entrega.
42. Como cliente, saio da conta.
43. Como cliente, quando os dados não carregam, tento de novo.

## Decisões e escopo

**Rota**

- `/minha-conta`, título "Minha conta", só com sessão de cliente. Sem sessão vai para `/entrar`; outro perfil vai para `/inicio`.
- `/inicio` com sessão de cliente leva a `/minha-conta`, inclusive logo depois do código de acesso.

**Chamada**

- `GET /api/v1/clientes/me` com `Authorization: Bearer <token>`. O token não vai em chamadas que não sejam `/me`.
- `401`: apaga a sessão e vai para `/entrar` com "Sua sessão expirou.".
- Outra falha: "Não foi possível carregar seus dados." e o botão "Tentar novamente".
- Enquanto carrega: "Carregando seus dados…".
- A sessão que vence com a tela aberta se comporta como na página inicial (volta a `/entrar` com o aviso).

**Cabeçalho**

- "Fominha" (sem link) e o link "Minha conta", marcado como página atual.
- Botão com a inicial do nome e o nome; abre um menu com "Sair". Antes de os dados chegarem, o botão mostra o email da sessão.

**Tela**

- Título "Minha conta".
- Cartão "Dados pessoais": "Nome completo", "Telefone", "Email" e "CPF", todos somente leitura nesta feat; Email e CPF com "Não pode ser alterado.".
- Telefone com 10 ou 11 dígitos aparece formatado; outro valor aparece como veio.
- Cartão "Endereço de entrega": `Rua Silva Paulet, 1200, Apto 302` e, abaixo, `Aldeota · Fortaleza/CE · 60160-230`. Sem complemento, a primeira linha termina no número. Texto: "Para entregar em outro lugar, informe o endereço na hora de finalizar o pedido."

Fora do escopo: edição (feat 15), fidelidade visual (feat 16).

## Aceite

- [ ] Login de cliente, depois do código, termina em `/minha-conta`; login de entregador continua em `/inicio`.
- [ ] O `GET` leva o token; o login e os cadastros não levam, mesmo com sessão.
- [ ] CPF `12345678900` aparece como `***.456.789-**`; CEP `60160230` como `60160-230`.
- [ ] Complemento `null` não deixa vírgula sobrando nem a palavra "null".
- [ ] `401` leva a `/entrar` com "Sua sessão expirou."; `500` mostra a falha, e "Tentar novamente" refaz a chamada.
- [ ] "Sair" no menu apaga a sessão e leva a `/entrar`.

## Verificação

- Testes pelo DOM com `HttpTestingController`: cabeçalho enviado, formatação, redirecionamentos e cada resposta. Não pega o contrato real.
- Manual com a API no ar, um cliente descartável e o código lido no Mailpit (porta 8025).

## Bloqueada por

Nada.

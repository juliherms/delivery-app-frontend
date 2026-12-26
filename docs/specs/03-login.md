# Plano 03: login

Status: aprovado. Feats 8 e 9 implementadas; feat 10 pendente.

## Objetivo

Clientes, restaurantes, entregadores e Admin entram com email e senha. O cliente confirma também um código de 6 dígitos enviado por email. Depois de entrar, a pessoa vê uma página inicial provisória e pode sair.

Referências:

- Tela: `docs/Login-html_1.zip` (`Main.dc.html`)
- Contrato: `POST /api/v1/auth/login`, `/auth/mfa/verificar`, `/auth/mfa/reenviar` (públicos)
- Regras: repositório `juliherms/delivery-app-api` (spec 07, MFA do cliente; glossário: MFA, desafio, código de acesso)
- Padrões: planos 01 e 02
- Decisão de sessão: `docs/adr/0001-sessao-no-sessionstorage.md`

## Contrato

| Chamada | Envia | Recebe | Erros |
|---|---|---|---|
| `POST /auth/login` | `email`, `senha` | `{ token, expiresIn }` ou, para cliente, `{ desafio, expiraEm }` | `400`, `401`, `503` |
| `POST /auth/mfa/verificar` | `desafio`, `codigo` | `{ token, expiresIn }` | `400`, `401` |
| `POST /auth/mfa/reenviar` | `desafio` | `{ desafio, expiraEm }` | `401`, `429`, `503` |

O token é um JWT com `email` e `groups` (um perfil: `CLIENTE`, `RESTAURANTE`, `ENTREGADOR` ou `ADMIN`). `expiresIn` é em segundos (3600). Não há nome no token, renovação nem logout na API.

## Decisões

| Tema | Decisão |
|---|---|
| Etapa do código | No mesmo cartão do mockup (o mockup não a desenha) |
| Depois de entrar | Uma página inicial provisória em `/inicio`: email, perfil e "Sair" |
| Sessão | Token em `sessionStorage` |
| Cadastro de cliente | O link do mockup fica de fora até a tela existir |
| Texto do painel | "Pague em dinheiro, PIX ou cartão." no lugar do texto do mockup, que dizia que PIX e cartão chegariam depois |
| Endereço desconhecido | Passa a levar para `/entrar` |

Fora do escopo: recuperação de senha, "lembrar de mim", cadastro de cliente, áreas de cada perfil, chamadas autenticadas à API.

## Feats

1. **feat 8:** login com senha, sessão, página inicial e sair.
2. **feat 9:** etapa do código de acesso do cliente. Depende da feat 8.
3. **feat 10:** visual, celular e acessibilidade. Depende da feat 9.

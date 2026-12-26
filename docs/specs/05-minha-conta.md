# Plano 05: Minha conta do cliente

Status: aprovado. Feat 14 implementada; feats 15 e 16 pendentes.

## Objetivo

O cliente que entra cai em "Minha conta": vê seus dados e o endereço de entrega, e altera nome e telefone.

Referências:

- Tela: `docs/Cliente · Meus dados-html.zip` (`MeusDados.dc.html`)
- Contrato: `GET` e `PUT /api/v1/clientes/me` (perfil `CLIENTE`)
- Regras: repositório `juliherms/delivery-app-api`
- Padrões: planos 03 e 04; sessão em `docs/adr/0001-sessao-no-sessionstorage.md`

## Contrato

| Chamada | Envia | Recebe | Erros |
|---|---|---|---|
| `GET /clientes/me` | | `codigo`, `nome`, `email`, `cpf`, `telefone`, `enderecos[]` | `401`, `403`, `404` |
| `PUT /clientes/me` | `nome` (até 120), `telefone` (até 20) | o mesmo que o `GET` | `400`, `401`, `403`, `404` |

O CPF vem completo. O CEP vem só com dígitos, e o complemento ausente vem `null`. O token não traz o nome. A API não altera email, CPF nem endereço.

## Decisões

| Tema | Decisão |
|---|---|
| Destino do login | O cliente vai para `/minha-conta`; os outros perfis continuam em `/inicio` |
| Token na API | Só as chamadas `/me` levam `Authorization: Bearer`; `401` nelas encerra a sessão como vencida |
| Navegação | Só "Minha conta". "Restaurantes" e "Meus pedidos" entram quando as telas existirem |
| Logotipo | Não é link (no mockup leva a "Restaurantes", que não existe) |
| Sair | Menu aberto pelo avatar e nome no cabeçalho (o mockup não desenha) |
| CPF | Mostrado como `***.456.789-**` |
| Endereço | O primeiro da lista, somente leitura |

Outras rotas protegidas sem `/me` (como `/pedidos`) precisam ser incluídas no interceptor quando ganharem tela.

Fora do escopo: restaurantes, pedidos, alterar email, CPF, senha ou endereço, mais de um endereço, renovação de sessão.

## Feats

1. **feat 14:** chegar à tela e ver os dados.
2. **feat 15:** alterar nome e telefone. Depende da feat 14.
3. **feat 16:** visual, celular e acessibilidade. Depende da feat 15.

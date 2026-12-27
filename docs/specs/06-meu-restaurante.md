# Plano 06: Meu restaurante

Status: aprovado. Feats 17 e 18 implementadas; feats 19 e 20 pendentes.

## Problema e resultado

O dono de restaurante que entra cai numa página provisória e não vê a situação do cadastro nem consegue abrir para pedidos. Passa a cair em "Meu restaurante": vê a situação, abre ou fecha, consulta os dados e acompanha três números.

Referências:

- Tela: `docs/Restaurante · Meu restaurante-html.zip` (`RestPainel.dc.html`)
- Contrato: `/api/v1/restaurantes/me/**` (perfil `RESTAURANTE`)
- Regras e vocabulário (Abertura, Aprovação, Bloqueio): repositório `juliherms/delivery-app-api`
- Padrões: plano 05; sessão em `docs/adr/0001-sessao-no-sessionstorage.md`

## Contrato

| Chamada | Envia | Recebe | Erros |
|---|---|---|---|
| `GET /restaurantes/me` | | `codigo`, `nome`, `cnpj`, `endereco`, `taxaEntrega`, `status`, `aberto`, `emailResponsavel` | `401`, `403`, `404` |
| `PATCH /restaurantes/me/abertura` | `{aberto}` | o mesmo que o `GET` | `400`, `401`, `403`, `422` (não está `ATIVO`) |
| `GET /restaurantes/me/pedidos?status=CONFIRMADO&size=1` | | `totalElements` | `401`, `403` |
| `GET /restaurantes/me/categorias` | | lista de categorias | `401`, `403` |
| `GET /restaurantes/me/produtos?size=1` | | `totalElements` | `401`, `403` |

`status` é `PENDENTE_APROVACAO`, `ATIVO` ou `BLOQUEADO`. CNPJ e CEP vêm só com dígitos, e o complemento ausente vem `null`. A API não devolve o nome do responsável nem permite editar os dados.

## Decisões

| Tema | Decisão |
|---|---|
| Rota | `/meu-restaurante`, destino do login do restaurante |
| Menu | Só "Meu restaurante" e "Sair". "Pedidos" e "Cardápio" entram quando as telas existirem |
| Logotipo | Não é link |
| Responsável | Só o email |
| Cartões de números | Sem link |
| Atualização | Ao abrir ou recarregar a tela; sem atualização automática |
| Aguardando aceite | Pedidos `CONFIRMADO` |
| Contagem de produtos | Inclui os indisponíveis |
| Fechar o restaurante | Sem confirmação |
| Textos dos avisos | Os do mockup, mesmo citando cardápio e pedidos, ainda sem tela |

Fora do escopo: telas de Pedidos e Cardápio, edição dos dados do restaurante, atualização automática.

## Feats

1. **feat 17:** entrar e ver o restaurante.
2. **feat 18:** abrir e fechar para pedidos. Depende da feat 17.
3. **feat 19:** cartões de números. Depende da feat 17.
4. **feat 20:** visual, celular e acessibilidade. Depende das feats 18 e 19.

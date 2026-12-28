# Plano 08: Restaurantes, a tela inicial do Admin

Status: feats 25 a 27 implementadas. Falta a revisão humana (visual e leitor de tela).

## Problema e resultado

O Admin entra e cai na página provisória "Você entrou". Restaurantes cadastrados ficam em "Pendente de aprovação" sem ninguém poder aprovar pela aplicação. Passa a ter a tela "Restaurantes": vê todos, filtra por situação, aprova, reprova, bloqueia e reativa.

Referências:

- Tela: `docs/Admin · Restaurantes-html_1.zip` (`AdminRestaurantes.dc.html`)
- Contrato: `/api/v1/admin/restaurantes` (perfil `ADMIN`)
- Padrões: planos 06 e 07; sessão em `docs/adr/0001-sessao-no-sessionstorage.md`

## Contrato

| Chamada | Envia | Recebe | Erros |
|---|---|---|---|
| `GET /admin/restaurantes?status&page&size` | `status` opcional | `{content, page, size, totalElements}`; `size` de 1 a 100 | `400`, `401`, `403` |
| `PATCH /admin/restaurantes/{codigo}/status` | `{status}` | o restaurante | `400`, `401`, `403`, `404`, `409` |

- Item: `{codigo, nome, cnpj, endereco, taxaEntrega, status, aberto, emailResponsavel}`.
- `status`: `PENDENTE_APROVACAO`, `ATIVO` ou `BLOQUEADO`. A lista vem em ordem de nome, sem outra opção de ordenação.
- Transições: pendente vai para ativo ou bloqueado; ativo e bloqueado alternam. Nada volta para pendente. Pedir o status atual dá `409`.
- Bloquear fecha o restaurante e não cancela pedidos em andamento. Reativar não reabre.
- Não há rota de contagem: cada contagem sai do `totalElements` de uma consulta filtrada.

## Decisões

| Tema | Decisão |
|---|---|
| Rota | `/admin/restaurantes`, só para o perfil Admin; é a área do Admin ao entrar |
| Menu | "Restaurantes" e "Sair". "Pedidos" entra quando a tela existir |
| Filtro inicial | "Pendentes" |
| Confirmação | Bloquear e Reprovar pedem; Aprovar e Reativar são imediatos |
| Dados exibidos | Só os do mockup: nome, CNPJ, cidade/UF e status |
| Paginação | 20 por página, com "Anterior" e "Próxima" (o mockup não desenha os botões) |
| Ordem | A da API, por nome (o mockup mostra os pendentes no topo) |
| Atualização | Ao abrir, ao trocar de filtro ou página e depois de cada ação; sem atualização automática |

Fora do escopo: Pedidos do Admin, aprovação de entregadores, detalhes do restaurante, busca por nome, mudanças no backend.

Limitação aceita: a API não distingue reprovado de bloqueado. Um restaurante reprovado aparece como "Bloqueado", com "Reativar".

## Feats

1. **feat 25** (#52): entrar como Admin e ver a lista, com filtros e paginação.
2. **feat 26** (#53): aprovar, reprovar, bloquear e reativar. Depende da feat 25.
3. **feat 27** (#54): visual, celular e acessibilidade. Depende da feat 26.

# Plano 09: lista pública de restaurantes, a página inicial

Status: feats 28 a 30 implementadas. Falta a revisão humana (visual e leitor de tela).

## Problema e resultado

Quem chega ao site cai no login e não vê o que o Fominha oferece. O endereço inicial passa a mostrar os restaurantes, sem conta, com busca por nome e cidade.

Referências:

- Tela: `docs/Lista pública de restaurantes-html_2.zip` (`Restaurantes.dc.html`)
- Contrato: `GET /api/v1/restaurantes`
- Sessão: `docs/adr/0001-sessao-no-sessionstorage.md`

## Contrato

| Chamada | Envia | Recebe |
|---|---|---|
| `GET /restaurantes?nome&cidade&page&size` | tudo opcional; `size` de 1 a 100 | `{content, page, size, totalElements}` |

- Pública. Item: `{codigo, nome, cidade, uf, taxaEntrega, aberto}`.
- Só restaurantes ativos, abertos e fechados, em ordem de nome. Não há filtro de abertos.
- `nome` e `cidade` são "contém", sem diferenciar acentos nem maiúsculas.

## Decisões

| Tema | Decisão |
|---|---|
| Endereço | `/`, público; endereços inexistentes levam a ele |
| Fechados | Aparecem, esmaecidos, com "Fechado agora" |
| Clique no cartão | Nenhum, até existir o desenho do cardápio público |
| Cliente | Vai para a lista ao entrar (antes ia para "Minha conta") |
| Restaurante e Admin | Vão para a própria área |
| Visitante, cliente e entregador | Veem a lista |
| "Meus pedidos" | Fora, até a tela existir |
| Atualização | Ao abrir, buscar ou trocar de página; sem atualização automática |

Fora do escopo: cardápio público, pedidos, filtro "só abertos", mudanças no backend.

## Feats

1. **feat 28** (#59): a lista como página inicial, cabeçalho e redirecionamentos.
2. **feat 29** (#60): busca e paginação. Depende da feat 28.
3. **feat 30** (#61): visual, celular e acessibilidade. Depende da feat 29.

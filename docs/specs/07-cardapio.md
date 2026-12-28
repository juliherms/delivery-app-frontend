# Plano 07: Cardápio do restaurante

Status: aprovado. Feats 21 a 24 implementadas. Falta a revisão humana (visual e leitor de tela).

## Problema e resultado

O dono de restaurante não tem tela para montar o cardápio, embora o aviso de "Meu restaurante" diga para montar categorias e produtos. Passa a ter a tela "Cardápio": vê, cria, edita e apaga categorias e produtos, e define o que está disponível.

Referências:

- Tela: `docs/Restaurante · Gerenciar cardápio-html.zip` (`RestCardapio.dc.html`)
- Contrato: `/api/v1/restaurantes/me/categorias` e `/produtos` (perfil `RESTAURANTE`)
- Padrões: plano 06; sessão em `docs/adr/0001-sessao-no-sessionstorage.md`

## Contrato

| Chamada | Envia | Recebe | Erros |
|---|---|---|---|
| `GET /restaurantes/me/categorias` | | lista `{codigo, nome, ordemExibicao}`, já ordenada | `401`, `403` |
| `POST /restaurantes/me/categorias` | `{nome, ordemExibicao}` | `201`, a categoria | `400`, `401`, `403`, `409` (nome repetido) |
| `PUT /restaurantes/me/categorias/{codigo}` | o mesmo | a categoria | `400`, `401`, `403`, `404`, `409` |
| `DELETE /restaurantes/me/categorias/{codigo}` | | `204` | `401`, `403`, `404`, `422` (tem produtos) |
| `GET /restaurantes/me/produtos?page&size` | | `{content, page, size, totalElements}`; `size` máximo 100 | `400`, `401`, `403` |
| `POST /restaurantes/me/produtos` | `{nome, descricao, preco, categoriaCodigo, disponivel}` | `201`, o produto | `400`, `401`, `403`, `404`, `409` |
| `PUT /restaurantes/me/produtos/{codigo}` | o mesmo | o produto | `400`, `401`, `403`, `404`, `409` |
| `DELETE /restaurantes/me/produtos/{codigo}` | | `204` | `401`, `403`, `404` |

- Categoria: nome obrigatório, até 100 caracteres, único no restaurante. `ordemExibicao` é um inteiro a partir de 0, opcional; as sem ordem vêm no fim. No `PUT`, omitir a ordem apaga a anterior.
- Produto: nome obrigatório, até 120 caracteres, único na categoria; descrição até 500, opcional; preço de 0,01 a 99.999.999,99.
- A comparação de nomes não diferencia maiúsculas e ignora espaços nas pontas.
- A API permite gerenciar o cardápio com o restaurante em qualquer situação, inclusive pendente e bloqueado.

## Decisões

| Tema | Decisão |
|---|---|
| Rota | `/meu-restaurante/cardapio`, só para o perfil Restaurante |
| Menu | "Meu restaurante", "Cardápio" e "Sair". "Pedidos" entra quando a tela existir |
| Formulário de categoria | Cartão na página, no estilo do de produto; só um formulário aberto por vez |
| Apagar | Sempre pede confirmação |
| Disponibilidade | Muda só pelo formulário do produto |
| Categoria selecionada | A primeira, ao abrir a tela |
| Contagem por categoria | Inclui os indisponíveis |
| Cartões de "Meu restaurante" | Continuam sem link |
| Atualização | Ao abrir a tela e depois de cada alteração feita nela; sem atualização automática |

Fora do escopo: tela de Pedidos, foto de produto, reordenar arrastando, alterar disponibilidade pela tabela, mudanças no backend.

## Feats

1. **feat 21:** ver o cardápio.
2. **feat 22:** criar, editar e apagar categoria. Depende da feat 21.
3. **feat 23:** criar, editar e apagar produto. Depende da feat 22.
4. **feat 24:** visual, celular e acessibilidade. Depende da feat 23.

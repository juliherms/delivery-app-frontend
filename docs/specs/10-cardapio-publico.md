# Plano 10: cardápio público e sacola

Status: feats 31 e 32 implementadas; 33 e 34 pendentes.

## Problema e resultado

A lista pública não leva a lugar nenhum. A pessoa passa a abrir o cardápio de um restaurante, montar a sacola sem conta e só entrar quando for para o pagamento.

Referências:

- Tela: `docs/Cardápio público + sacola-html_1.zip` (`Cardapio.dc.html`)
- Contrato: `GET /api/v1/restaurantes/{codigo}/cardapio`
- Plano 09 (lista pública); sessão em `docs/adr/0001-sessao-no-sessionstorage.md`

## Contrato

`GET /restaurantes/{codigo}/cardapio`, pública:

- `200`: `{restaurante: {codigo, nome, cidade, uf, taxaEntrega, aberto}, categorias: [{codigo, nome, ordemExibicao, produtos: [{codigo, nome, descricao, preco}]}]}`. Só produtos disponíveis e categorias com algum.
- `404`: restaurante inexistente ou não `ATIVO`.

Limites de `POST /pedidos` (feito num plano futuro) que a sacola já respeita: um restaurante, de 1 a 30 produtos sem repetição, de 1 a 20 unidades cada, observação de até 200 caracteres. Só o perfil Cliente pede.

## Decisões

| Tema | Decisão |
|---|---|
| Endereço do cardápio | `/restaurantes/{codigo}`, público |
| Restaurante e Admin logados | Vão para a própria área |
| Sacola | `localStorage`, um restaurante por vez; "Sair" apaga |
| Outro restaurante | Pergunta antes de esvaziar |
| Login | Só em "Ir para pagamento"; depois volta a `/pagamento` |
| Pagamento | Tela provisória com o resumo; o checkout é o próximo plano |
| Topo do cardápio | Cidade, UF e taxa; a API não devolve rua nem bairro |

Fora do escopo: criar o pedido, endereço de entrega, formas de pagamento, "Meus pedidos", sacola visível na lista, barra fixa de sacola no celular, mudanças no backend.

## Feats

1. **feat 31** (#66): ver o cardápio.
2. **feat 32** (#67): montar a sacola. Depende da feat 31.
3. **feat 33** (#68): ir para pagamento com login. Depende da feat 32.
4. **feat 34** (#69): visual, celular e acessibilidade. Depende da feat 33.

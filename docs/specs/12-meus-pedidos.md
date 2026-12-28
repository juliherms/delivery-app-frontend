# Plano 12: meus pedidos (feat 41)

Status: implementado. Issue #90.

## Problema e resultado

Depois de confirmar um pedido, o cliente só o revê se guardar o endereço da tela. Passa a ter a lista dos seus pedidos em `/pedidos`, e a abrir cada um a partir dela.

Referências:

- Tela: `docs/Cliente · Meus pedidos-html.zip` (`MeusPedidos.dc.html`)
- Contrato: `docs/openapi`; `GET /pedidos`
- Plano 11 (finalizar pedido e tela do pedido)

## User stories

127. Como cliente, vejo meus pedidos, do mais novo ao mais antigo.
128. Como cliente, filtro a lista por status.
129. Como cliente, abro um pedido e volto à lista onde estava.
130. Como visitante, entro na minha conta antes de ver a lista.
131. Como cliente, uso a lista pelo celular, só com teclado ou com leitor de tela.

## Contrato

`GET /pedidos?status=&page=&size=` (perfil Cliente):

```
{ content: [{ codigo, restaurante: { codigo, nome }, status, formaPagamento, total, criadoEm }],
  page, size, totalElements }
```

- `status` é opcional e aceita um só: `AGUARDANDO_PAGAMENTO`, `CONFIRMADO`, `EM_PREPARO`, `PRONTO_PARA_RETIRADA`, `ENTREGADOR_ATRIBUIDO`, `SAIU_PARA_ENTREGA`, `ENTREGUE`, `CANCELADO`.
- `page` começa em 0; `size` vai de 1 a 100.
- A ordem é do pedido mais novo para o mais antigo.

Todos os campos do mockup vêm da resposta. A forma de pagamento vem e não é mostrada na lista.

## Decisões e escopo

### Acesso

- Só Cliente. Visitante vai para o login e volta ao mesmo endereço, com filtro e página. Os outros perfis vão para a sua área.
- O cabeçalho do cliente ganha "Meus pedidos", entre "Restaurantes" e "Minha conta". Visitante não vê o link.
- Sessão que vence com a lista aberta: login e volta à mesma consulta. Depois de "Sair", não há volta.

### Lista

- Colunas do mockup: Pedido, Restaurante, Feito em, Total, Status e a seta de abrir.
- Número: `#` e os 6 primeiros caracteres do código, em maiúsculas. Dois pedidos podem, raramente, mostrar o mesmo número; o endereço usa o código inteiro.
- Feito em: `20/12 · 19:42`, no fuso do navegador; o ano só aparece quando não é o atual.
- Status: os mesmos nomes da tela do pedido, com uma cor por etapa.
- A seta repete o link do número e fica fora do teclado e do leitor de tela.
- Em tela estreita, a tabela rola dentro do cartão; a página não rola de lado.
- Carregando, falha com "Tentar novamente" e lista vazia. Sem filtro: "Você ainda não fez pedidos." e "Ver restaurantes". Com filtro: "Nenhum pedido …", conforme o status.

### Filtros e paginação

- "Todos" e um botão para cada um dos oito status. O mockup tem cinco; sem os demais não daria para filtrar um PIX aguardando nem um pedido entregue.
- 20 por página. "Anterior" e "Próxima" só aparecem quando há mais de uma página.
- Filtro e página ficam no endereço (`?status=&pagina=`, a partir de 1). Valor inválido é ignorado; página além do fim vai para a última.

### Tela do pedido

- Continua em `/pedidos/{codigo}`, agora com o número curto e "← Meus pedidos".
- O link volta à última consulta da mesma conta. Fica só em memória: depois de recarregar, leva à lista sem filtro (como na ADR 0002).

### Fora do escopo

Cancelar, acompanhar em tempo real, atualizar a lista sozinha, buscar por número ou restaurante, escolher quantos itens por página e mockup novo da tela do pedido.

## Exemplos de aceite

| Ação | Resultado esperado |
|---|---|
| Visitante abre `/pedidos?status=CONFIRMADO` e entra | Volta a `/pedidos?status=CONFIRMADO`, com "Confirmados" marcado |
| Perfil Restaurante abre `/pedidos` | Vai para `/meu-restaurante`; nada é consultado |
| Pedido com código `7f3a2c10-…`, total 62,9 | Linha com `#7F3A2C` e "R$ 62,90" |
| Filtro "Saiu para entrega" sem pedidos | "Nenhum pedido saiu para entrega."; endereço com o status |
| 25 pedidos, "Próxima" | `pagina=2`, "21–25 de 25", foco continua em "Próxima" |
| Troca de página falha | Aviso de falha; o foco vai para o título |
| Abrir um pedido filtrando "Confirmados" e voltar pelo link | Lista com "Confirmados" |
| Sair e entrar com outra conta na mesma aba | O link não traz o filtro da conta anterior |

## Verificação

| Comportamento | Por onde | O que não pega |
|---|---|---|
| Acesso, parâmetros, filtros, paginação, falhas, foco e anúncios | Testes pelo DOM com HTTP simulado | Divergência entre o simulado e a API; sessão que vence com a lista aberta não tem teste |
| Pedido novo na lista, filtro, detalhe e volta, login com retorno | Navegador com a API e o Mailpit | Vários status e várias páginas: só nos testes |
| Conferência de envio sem resposta, que usa a mesma chamada | Testes do finalizar pedido | — |
| Largura: 1280, 810, 360 e 320px, e nome longo em 320px | Navegador com a API simulada; comparação com o mockup em 1280 e 360px | Julgamento visual: revisão humana |
| Leitor de tela | Revisão humana (#92) | Pendente |

## Pontos em aberto

Nenhum impede o merge.

- Na tela do pedido, "Meus pedidos" do cabeçalho não fica marcado.
- Revisão com leitor de tela e comparação visual humana: pendentes na #92.

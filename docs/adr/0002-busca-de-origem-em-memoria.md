# 0002: busca de origem da lista só em memória

Status: aceito.

## Contexto

No cardápio público, "← Restaurantes" deve voltar à busca e à página da lista de onde a pessoa veio. O endereço do cardápio (`/restaurantes/{codigo}`) não carrega essa informação.

## Decisão

Guardar os parâmetros da última busca num serviço em memória (`UltimaBusca`). A lista escreve; o cardápio lê para montar o link.

Depois de recarregar a página, ou ao abrir um cardápio em nova aba, o link leva à lista sem filtro, como num acesso por link direto.

## Alternativas

- `state` da navegação: sobrevive à recarga e acompanha cada entrada do histórico, mas não vale para nova aba.
- `sessionStorage`: sobrevive à recarga, mas uma aba aberta por um cartão nem sempre recebe o armazenamento da aba de origem.
- Busca no endereço do cardápio (`?nome=…&pagina=…`): vale em todos os casos, mas suja um endereço feito para ser compartilhado.

## Consequências

- O endereço do cardápio continua curto e compartilhável.
- Recarga e nova aba perdem a busca de origem.
- Voltando pelo histórico do navegador a um cardápio aberto antes, o link aponta para a busca mais recente, não para a daquela visita.
- Se isso incomodar, o `state` da navegação é a troca mais barata.

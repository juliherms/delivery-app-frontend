# feat 32: montar a sacola sem login

Issue: #67

## Problema e resultado

A pessoa vê o cardápio, mas não consegue escolher nada. Ao fim desta feat, monta a sacola sem conta e a encontra quando volta.

Plano: `docs/specs/10-cardapio-publico.md`. Tela: `Cardapio.dc.html`.

## User stories

107. Como visitante, adiciono produtos à sacola sem entrar.
108. Como visitante, mudo quantidades, removo itens e deixo uma observação.
109. Como visitante, vejo subtotal, taxa de entrega e total.
110. Como visitante, encontro a sacola ao recarregar ou voltar depois.
111. Como visitante, sou avisado antes de trocar a sacola por outra de outro restaurante, e quando um produto deixa de estar disponível.

## Decisões e escopo

- "+" em cada produto ("Adicionar {produto} à sacola") soma uma unidade.
- Limites do backend: 20 por produto (o "+" desativa), 30 produtos diferentes ("A sacola aceita até 30 produtos diferentes.") e observação de até 200 caracteres. A observação é por produto.
- Painel "Sua sacola", com "Itens de um restaurante por pedido.", e por item: nome, subtotal, "−", quantidade, "+", preço unitário e observação. "−" com uma unidade remove o item.
- Totais: subtotal, taxa de entrega e total, calculados em centavos. O preço que vale no pedido é o do servidor.
- Vazia: "Sua sacola está vazia.", sem totais.
- Um restaurante por vez. Adicionar de outro pergunta "Esvaziar a sacola de {nome} e começar outra?", com "Cancelar" e "Esvaziar". Confirmar descarta a antiga e adiciona o produto.
- No cardápio de outro restaurante, o painel não mostra os itens: diz "Você tem uma sacola em {nome}." com o link "Ver sacola" para o cardápio dele.
- Guardada em `localStorage`. Conteúdo ilegível vale como sacola vazia; sem `localStorage`, a sacola vale só enquanto a página estiver aberta. Mudança feita em outra aba aparece nesta.
- Qualquer "Sair" apaga a sacola. Sessão vencida ou `401` não apagam. Entrar mantém a sacola montada antes.
- Ao abrir o cardápio do restaurante da sacola, nome, preço e taxa são atualizados pelos da API. Produto que não veio sai, com "{produto} não está mais disponível e saiu da sacola.".
- Restaurante da sacola que responde `404` faz a sacola ser descartada, com aviso.
- Fechado: os "+" (cardápio e sacola) ficam desativados; "−" e observação continuam. A sacola é mantida.
- O botão final é da feat 33.

## Aceite

- [ ] Sem sessão, adicionar duas vezes o mesmo produto mostra quantidade 2 e o subtotal dobrado.
- [ ] R$ 42,00 mais duas vezes R$ 6,50, com taxa R$ 7,90, dá subtotal R$ 55,00 e total R$ 62,90.
- [ ] Recarregar mantém itens, quantidades e observação.
- [ ] Com itens do restaurante A, "+" no B pergunta; "Cancelar" não muda nada.
- [ ] Na unidade 20 o "+" desativa; "−" na unidade 1 remove o item.
- [ ] Preço alterado no servidor aparece na sacola ao reabrir o cardápio; produto indisponível sai com aviso.
- [ ] Uma falha ao carregar o cardápio não remove nada da sacola.
- [ ] "Sair" apaga a sacola.

## Verificação

- Testes do serviço da sacola (limites, valores, conteúdo ilegível) e pelo DOM (fluxos e avisos). Não pegam o comportamento entre abas de um navegador real.
- Manual no navegador: recarregar, fechar e abrir, duas abas.

## Bloqueada por

feat 31 (#66).

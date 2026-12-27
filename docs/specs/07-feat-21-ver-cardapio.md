# feat 21: ver o cardápio

Issue: #43

## Problema e resultado

O restaurante não consegue ver o próprio cardápio. Ao fim desta feat, abre "Cardápio" pelo menu e vê as categorias e os produtos de cada uma.

Plano: `docs/specs/07-cardapio.md`. Tela: `RestCardapio.dc.html`.

## User stories

62. Como dono de restaurante, abro meu cardápio pelo menu.
63. Como dono, vejo minhas categorias na ordem de exibição e quantos produtos cada uma tem.
64. Como dono, escolho uma categoria e vejo seus produtos, com preço e disponibilidade.
65. Como sistema, não mostro o cardápio a quem não é o restaurante logado.

## Decisões e escopo

- Rota `/meu-restaurante/cardapio`, título "Cardápio". Sem sessão vai para `/entrar`; outro perfil vai para a própria área.
- O menu lateral vira um componente usado pelas duas telas do restaurante, com "Meu restaurante", "Cardápio" (marcando a atual) e "Sair".
- Cartão "Categorias · ordem de exibição": ordem (ou "—"), nome e quantidade entre parênteses, na ordem que a API devolve. A primeira vem selecionada.
- Cartão de produtos da categoria selecionada: tabela com "Produto", "Preço" (R$) e "Disponível" ("Sim" ou "Não · oculto"). A coluna "Ações" chega na feat 23.
- A tela busca todos os produtos, página por página (`size=100`), e separa por categoria.
- Sem categorias: "Nenhuma categoria ainda." Categoria sem produtos: "Nenhum produto nesta categoria."
- Falha em qualquer busca: "Não foi possível carregar seu cardápio." com "Tentar novamente"; nada parcial é mostrado. `401` encerra a sessão e leva ao login.

## Aceite

- [ ] O restaurante chega à tela pelo menu; cliente e visitante não.
- [ ] Categorias com ordem 0, 1 e sem ordem aparecem nessa sequência, a última com "—".
- [ ] Categoria com 2 produtos disponíveis e 1 indisponível mostra "(3)" e lista os três.
- [ ] Escolher outra categoria troca o título e a tabela, sem nova busca.
- [ ] Com 101 produtos, todos entram nas contagens.
- [ ] Falha só na segunda página de produtos mostra o erro, e não contagens incompletas.

## Verificação

- Testes pelo DOM com `HttpTestingController`, incluindo a paginação e a falha parcial.
- Manual com a API no ar. Os testes não pegam diferença entre o contrato e a API real.

## Bloqueada por

Nada.

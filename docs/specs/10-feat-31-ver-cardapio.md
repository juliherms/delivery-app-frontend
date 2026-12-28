# feat 31: ver o cardápio público do restaurante

Issue: #66

## Problema e resultado

A lista mostra os restaurantes, mas não o que eles vendem. Ao fim desta feat, escolher um restaurante abre o cardápio, sem exigir conta.

Plano: `docs/specs/10-cardapio-publico.md`. Tela: `Cardapio.dc.html`.

## User stories

103. Como visitante, escolho um restaurante na lista e vejo o cardápio.
104. Como visitante, vejo se o restaurante está aberto, de que cidade é e quanto custa a entrega.
105. Como visitante, vou direto a uma categoria.
106. Como visitante, entendo quando o cardápio está carregando, falhou, está vazio ou o restaurante não existe.

## Decisões e escopo

- Rota `/restaurantes/{codigo}`, pública. `/restaurantes/cadastro` continua sendo o cadastro. Título da aba: o nome do restaurante.
- Restaurante e Admin logados vão para a própria área, como em `/`.
- Todo cartão da lista, inclusive o fechado, vira link para o cardápio. Isso substitui "cartões não são clicáveis" do plano 09.
- Cabeçalho da lista (`shared/topo`), com "Restaurantes" como item atual.
- Topo: inicial com a mesma cor do cartão na lista, "← Restaurantes", nome, "Cidade/UF · Taxa de entrega R$ 7,90" e "Aberto" ou "Fechado agora". Sem rua nem bairro: a API não devolve.
- "← Restaurantes" volta à busca e à página de onde a pessoa veio; aberto por link direto, leva a `/`.
- Categorias como atalhos, na ordem da API, e cada uma com os produtos (nome, descrição, se houver, e preço). Categoria sem produto disponível não vem da API.
- Os atalhos rolam até a categoria sem mudar de rota. Um `href="#id"` cru não serve: com `<base href="/">` ele leva a `/#id`.
- Fechado: aviso "O restaurante está fechado agora. Você pode ver o cardápio, mas não consegue pedir.".
- Carregando: "Carregando cardápio…". Falha: "Não foi possível carregar o cardápio." e "Tentar novamente". Sem produtos: "Este restaurante ainda não tem produtos disponíveis.". `404`: "Restaurante não encontrado." e link para a lista.
- Botões "+" e sacola são da feat 32.

## Aceite

- [ ] Clicar num cartão abre `/restaurantes/{codigo}`; a consulta não leva `Authorization`.
- [ ] Depois de buscar "pizza", abrir um restaurante e usar "← Restaurantes" volta à busca "pizza".
- [ ] Clicar em "Bebidas" rola até a categoria e a rota continua a mesma.
- [ ] Restaurante fechado mostra o cardápio e o aviso.
- [ ] Um código inexistente mostra "Restaurante não encontrado.", e não a mensagem de falha.
- [ ] `/restaurantes/cadastro` continua abrindo o cadastro.

## Verificação

- Testes pelo DOM (`RouterTestingHarness`, `HttpTestingController`): rotas por perfil, dados, estados. Não pegam contrato divergente, rolagem nem visual.
- O teste que garante que o cartão não tem link muda.
- Manual com a API no ar: atalhos de categoria no navegador.

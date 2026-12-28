# feat 28: lista pública de restaurantes como página inicial

Issue: #59

## Problema e resultado

Quem chega ao site cai no login e não vê nenhum restaurante. Ao fim desta feat, o endereço inicial mostra os restaurantes, sem exigir conta.

Plano: `docs/specs/09-restaurantes-publico.md`. Tela: `Restaurantes.dc.html`.

## User stories

91. Como visitante, abro o site e vejo os restaurantes sem entrar.
92. Como visitante, vejo quais estão abertos, de que cidade são e quanto custa a entrega.
93. Como visitante, entendo quando a lista está carregando, falhou ou está vazia.
94. Como cliente, ao entrar caio na lista e vou dela para "Minha conta" e de volta.
95. Como pessoa logada, o endereço inicial me leva ao que é meu e me deixa sair.

## Decisões e escopo

- Rota `/`, título "Restaurantes", pública. Endereços inexistentes levam a ela (hoje levam a `/entrar`).
- Restaurante e Admin logados que abrem `/` vão para a própria área. Visitante, cliente e entregador veem a lista.
- A área do cliente passa a ser `/`: é para onde ele vai ao entrar e ao abrir `/inicio` ou uma tela de outro perfil. O entregador continua indo para `/inicio` ao entrar.
- Cabeçalho: marca "Fominha" e link "Restaurantes".
  - Visitante: "Entrar", que leva a `/entrar`.
  - Cliente: "Minha conta" e o menu com o nome e "Sair", como em "Minha conta". O nome vem de `GET /clientes/me`; se falhar, o menu continua, com inicial genérica, e a lista não é afetada. Um `401` aqui segue a regra atual (encerra a sessão e vai para `/entrar`).
  - Entregador: "Sair".
  - "Meus pedidos" não aparece.
- "Minha conta" ganha o link "Restaurantes".
- Sair pela lista mantém a pessoa na lista, como visitante. Nas telas protegidas, sair continua levando a `/entrar`.
- Sessão vencida ao abrir a lista: aparece como visitante, sem aviso e sem ir para o login.
- Título "Onde vamos pedir hoje?". Cartão: inicial do nome (decorativa), nome, "Cidade/UF · Entrega R$ 7,90" e "Aberto" ou "Fechado agora" (esmaecido).
- Cartões não são clicáveis.
- Ordem da API, por nome: abertos e fechados aparecem misturados. Não reordenar na tela.
- Acima da lista: "1 restaurante encontrado" ou "6 restaurantes encontrados" (o total da API, não o da página).
- Nesta feat só a primeira página (20). Busca e paginação são da feat 29.
- Carregando: "Carregando restaurantes…". Falha: "Não foi possível carregar os restaurantes." e "Tentar novamente". Vazio: "Nenhum restaurante disponível no momento.".

## Aceite

- [ ] Sem sessão, abrir `/` mostra a lista; a consulta não leva `Authorization`.
- [ ] Um restaurante fechado aparece na posição dele na ordem, com "Fechado agora".
- [ ] Com 21 ativos, mostra 20 cartões e "21 restaurantes encontrados".
- [ ] Cliente que entra com senha e código cai em `/`, com "Minha conta" no cabeçalho.
- [ ] Restaurante e Admin logados que abrem `/` vão para a área deles; entregador vê a lista.
- [ ] "Sair" na lista deixa a pessoa em `/`, com "Entrar".
- [ ] `/qualquer-coisa` leva a `/`.

## Verificação

- Testes pelo DOM (`RouterTestingHarness`, `HttpTestingController`): rotas por perfil, cabeçalho, cartões, estados. Não pegam contrato divergente nem visual.
- Os testes atuais que esperam o cliente em `/minha-conta` após o login, ou o endereço desconhecido em `/entrar`, mudam.
- Manual com a API no ar, sem sessão e com cada perfil.

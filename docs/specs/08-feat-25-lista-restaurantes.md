# feat 25: Admin vê os restaurantes

Issue: #52

## Problema e resultado

O Admin não tem área própria. Ao fim desta feat, entra e vê os restaurantes por situação.

Plano: `docs/specs/08-restaurantes-admin.md`. Tela: `AdminRestaurantes.dc.html`.

## User stories

78. Como Admin, ao entrar caio na tela "Restaurantes".
79. Como Admin, vejo primeiro os restaurantes que esperam aprovação.
80. Como Admin, filtro por situação e vejo quantos há em cada uma.
81. Como Admin, percorro as páginas quando há muitos restaurantes.
82. Como Admin, entendo quando a lista não pôde ser carregada e tento de novo.

## Decisões e escopo

- Rota `/admin/restaurantes`, com as guardas de sessão e de perfil; `cadaUmNaSuaArea` leva o Admin para ela. Visitante vai para o login; outros perfis, para a própria área.
- As chamadas de `/api/v1/admin/` passam a levar o token e a tratar o `401` como as de `/me`.
- Menu com a marca "Fominha Admin", "Restaurantes" e "Sair".
- Filtros "Pendentes · n", "Ativos · n", "Bloqueados · n" e "Todos" (sem número, como no mockup), com o escolhido indicado também para o leitor de tela. "Pendentes" vem escolhido.
- Tabela: Restaurante, CNPJ formatado, "Cidade/UF", Status ("Pendente", "Ativo · aberto", "Ativo · fechado", "Bloqueado").
- Rodapé: "Itens por página: 20", "1–20 de 47", "Anterior" e "Próxima", desativados nas pontas. Trocar de filtro volta à primeira página.
- Filtro vazio: "Nenhum restaurante pendente.", "... ativo.", "... bloqueado." ou "Nenhum restaurante cadastrado.".
- Lista e contagens são buscadas juntas; se qualquer uma falhar: "Não foi possível carregar os restaurantes." e "Tentar novamente".
- A resposta de um filtro ou página anterior nunca substitui a do atual.
- A coluna "Ações" é da feat 26.

## Aceite

- [ ] Entrar com o email do Admin leva a `/admin/restaurantes`, com "Pendentes" escolhido.
- [ ] As consultas levam `Authorization: Bearer`.
- [ ] Com 2 pendentes, 14 ativos e 1 bloqueado, os filtros mostram esses números.
- [ ] Com 21 ativos, "Próxima" mostra o 21º e "21–21 de 21"; trocar para "Pendentes" volta à página 1.
- [ ] Clicar em "Ativos" e logo em "Bloqueados", respondendo "Ativos" por último, mostra os bloqueados.
- [ ] Um restaurante ou cliente que abre `/admin/restaurantes` vai para a própria área.

## Verificação

- Testes pelo DOM (`RouterTestingHarness`, `HttpTestingController`): rota, cabeçalho, filtros, paginação e falhas. Não pegam contrato divergente nem visual.
- Os testes atuais que esperam o Admin em `/inicio` mudam.
- Manual com a API no ar, usando o Admin inicial do ambiente.

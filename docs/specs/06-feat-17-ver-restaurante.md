# feat 17: entrar e ver o restaurante

Issue: #35

## Problema e resultado

O dono de restaurante entra e não vê nada sobre o seu restaurante. Ao fim desta feat, cai em "Meu restaurante" com a situação e os dados.

Plano: `docs/specs/06-meu-restaurante.md`.

## User stories

50. Como dono, ao entrar caio em "Meu restaurante".
51. Como dono, vejo se meu restaurante está pendente, ativo ou bloqueado e o que isso significa.
52. Como dono, consulto CNPJ, taxa de entrega, endereço e email do responsável.
53. Como dono, saio da minha conta pelo menu.

## Decisões e escopo

- Rota `/meu-restaurante`, título "Meu restaurante", só para sessão `RESTAURANTE`. Sem sessão vai para `/entrar`; outro perfil vai para `/inicio`. `/inicio` e `/entrar` com restaurante logado levam a `/meu-restaurante`.
- Menu lateral: "Fominha" (sem link), "Meu restaurante" (página atual) e "Sair".
- Cabeçalho do conteúdo: nome do restaurante e selo da situação.

| `status` | Selo | Aviso |
|---|---|---|
| `PENDENTE_APROVACAO` | Pendente de aprovação | O Admin ainda não aprovou seu restaurante. Monte categorias e produtos à vontade; ele aparece para os clientes depois da aprovação. |
| `ATIVO` | Ativo | Seu restaurante aparece na lista pública. Abra quando estiver pronto para receber pedidos. |
| `BLOQUEADO` | Bloqueado | O Admin bloqueou seu restaurante e ele foi fechado. Pedidos já recebidos continuam: você pode aceitar, preparar e marcar como pronto. |

- "Dados do restaurante", somente leitura:
  - CNPJ no formato `12.345.678/0001-90`; taxa como `R$ 7,90` (zero é `R$ 0,00`).
  - Endereço numa linha: `Avenida Dom Luís, 500, Loja 2 · Meireles · Fortaleza/CE · 60115-170`; sem complemento, sem a vírgula a mais.
  - Responsável: o `emailResponsavel`.
- Carregando: "Carregando seu restaurante…", anunciado ao leitor de tela. `401`: sessão expirada, como em Minha conta. Outra falha: "Não foi possível carregar seu restaurante." e "Tentar novamente".
- A sessão que vence com a tela aberta leva a `/entrar`.

## Aceite

- [ ] O login de restaurante termina em `/meu-restaurante`, e a busca leva o token.
- [ ] Cada `status` mostra o selo e o aviso da tabela.
- [ ] CNPJ, taxa e endereço aparecem formatados, com e sem complemento.
- [ ] Cliente e entregador não abrem a tela nem fazem a chamada.
- [ ] Falha mostra a mensagem e "Tentar novamente" recarrega.

## Verificação

- Testes pelo DOM com rotas reais e `HttpTestingController`. Não pega o contrato real.
- Manual com a API no ar: restaurante descartável, aprovado e bloqueado pelo Admin.

## Bloqueada por

Nada.

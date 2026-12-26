# feat 1: cadastro de restaurante de ponta a ponta

Issue: #1

## Problema e resultado

O dono de um restaurante não tem como se cadastrar pela web. Ao fim desta feat, ele preenche uma tela, envia, e o restaurante é criado **pendente de aprovação** por `POST /api/v1/restaurantes`.

Plano: `docs/specs/01-cadastro-restaurante.md`. Tela: `CadastroRestaurante.dc.html`.

## User stories

1. Como dono, informo meu acesso, os dados e o endereço do restaurante e envio o cadastro.
2. Como dono, vejo que o cadastro foi recebido e está pendente de aprovação.
3. Como dono, não envio o mesmo cadastro duas vezes por clicar de novo.

## Decisões e escopo

- Angular 22 standalone, Angular Material, Reactive Forms tipados, Vitest.
- `.npmrc` do projeto usa `https://registry.npmjs.org/`.
- API por caminho relativo; `proxy.conf.json` encaminha `/api` para `http://localhost:8080` (a API não libera CORS).
- Rotas: `/restaurantes/cadastro` e `/entrar` (provisória). Demais caminhos vão para o cadastro.
- Campo opcional "Complemento", que não está no mockup; omitido do corpo quando vazio.
- `taxaEntrega` é enviada como número: `"7,90"` vira `7.9`.

Fora do escopo: validação e máscaras (feat 2), mensagens de erro da API (feat 3), fidelidade visual e acessibilidade (feat 4), login.

## Aceite

- [ ] Dados válidos enviam o corpo do contrato, com textos sem espaços nas pontas (a senha vai como digitada).
- [ ] Complemento vazio não aparece no corpo; `" Loja 2 "` é enviado como `"Loja 2"`.
- [ ] `201` troca o formulário pelo cartão "Cadastro recebido", com o nome devolvido e o selo "Pendente de aprovação".
- [ ] O botão fica desabilitado durante o envio e volta se a API falhar.

## Verificação

- `npx ng test --watch=false`: corpo enviado, sucesso e estado do botão. Não pega proxy nem contrato real.
- `npx ng serve` com a API do backend no ar: cadastro real com dados descartáveis. Pega proxy e contrato.

## Situação

Implementada no working tree, ainda **sem commit**. 4 testes passando, build sem avisos e jornada real com `201` no navegador. Revisão concluída (spec aprovada; ajustes menores de formatação e configuração aplicados). Falta revisão humana e commit antes de fechar.

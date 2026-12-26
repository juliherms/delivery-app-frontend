# Plano 01: cadastro de restaurante

Status: aprovado. Feats 1 e 2 implementadas; feats 3 e 4 pendentes.

## Objetivo

O dono de um restaurante cria o próprio acesso e o restaurante em uma única tela. O restaurante nasce **pendente de aprovação**.

Referências:

- Tela: `docs/Cadastro de restaurante-html_1.zip` (`CadastroRestaurante.dc.html`)
- Contrato: `http://localhost:8080/q/openapi`, `POST /api/v1/restaurantes` (público)
- Regras: repositório `juliherms/delivery-app-api`

## Decisões

| Tema | Decisão |
|---|---|
| Interface | Angular Material, com tema nas cores do mockup |
| Escopo | Fundação do projeto e tela de cadastro. `/entrar` é uma página provisória |
| Complemento | Campo opcional, ao lado do Número (não está no mockup) |
| Pacotes | `.npmrc` do projeto apontando para `https://registry.npmjs.org/` |

Fora do escopo: login, JWT, MFA, cardápio, abertura do restaurante e busca de endereço por CEP.

## Arquitetura

- Angular 22, componentes standalone, sem zone.js, estado com signals.
- Reactive Forms tipados.
- Testes unitários com Vitest (padrão do Angular CLI).
- Máscaras e validadores próprios, sem biblioteca extra.
- Fonte Roboto pelo pacote `@fontsource/roboto` (400, 500, 700).

```
src/app/
  core/api/        restaurante-api.ts, restaurante.models.ts, problem-details.ts
  shared/          validators/ (cnpj, cep, texto obrigatório), masks/ (cnpj, cep, moeda)
  features/
    restaurante-cadastro/   página, formulário, estado de sucesso
    entrar/                 página provisória
```

Rotas (lazy): `/restaurantes/cadastro`, `/entrar`; a raiz redireciona para o cadastro.

A API é chamada por caminho relativo (`/api/v1`). Em desenvolvimento, `proxy.conf.json` encaminha `/api` para `http://localhost:8080`, porque a API não libera CORS para `localhost:4200`.

## Campos

| Rótulo | Campo da API | Regra na tela | Envio |
|---|---|---|---|
| Nome do responsável | `nomeResponsavel` | obrigatório, até 120 | sem espaços nas pontas |
| Email | `email` | obrigatório, formato, até 180 | sem espaços nas pontas |
| Senha | `senha` | obrigatória, 8 a 72 | como digitada |
| Nome do restaurante | `nomeRestaurante` | obrigatório, até 120 | sem espaços nas pontas |
| CNPJ | `cnpj` | máscara e dígitos verificadores | com ou sem máscara |
| Taxa de entrega (R$) | `taxaEntrega` | obrigatória, mínimo 0, até 8 inteiros e 2 decimais | `"7,90"` vira `7.90` |
| CEP | `endereco.cep` | máscara `00000-000` | |
| Logradouro | `endereco.logradouro` | obrigatório, até 150 | |
| Número | `endereco.numero` | obrigatório, até 20 | |
| Complemento | `endereco.complemento` | opcional, até 100 | omitido se vazio |
| Bairro | `endereco.bairro` | obrigatório, até 100 | |
| Cidade | `endereco.cidade` | obrigatório, até 100 | |
| UF | `endereco.uf` | seleção entre as 27 | |

Campo obrigatório preenchido só com espaços é inválido.

## Respostas da API

| Resposta | Comportamento |
|---|---|
| `201` | Troca o formulário pelo cartão "Cadastro recebido", com o `nome` devolvido |
| `400` com `errors[]` | Marca cada campo pelo caminho em `errors[].campo` |
| `400` sem `errors[]` | Aviso geral com o `detail` |
| `409`, `detail` "CNPJ já cadastrado." | Erro no CNPJ: "Este CNPJ já está cadastrado." |
| `409`, `detail` "Email já cadastrado." | Erro no Email |
| Outro `409`, `5xx` ou falha de rede | Aviso geral; os dados continuam preenchidos |

Durante o envio o botão fica desabilitado, para não enviar duas vezes. O erro de um campo vindo do servidor some quando o campo é editado. A senha não é gravada em log nem em armazenamento do navegador.

## Visual

- Cores: primária `#A33A12`, hover `#8A300F`, fundo `#FFF8F6`, texto `#231917`, texto secundário `#53433F`, borda de campo `#85736E`, borda de cartão `#E6D7D2`, erro `#B3261E`.
- Aviso de aprovação: fundo `#FFF1D6`, texto `#3D2A00`.
- Conteúdo centralizado com 880px; cartões com raio 16px e padding 32px; botões com 44px de altura e raio 22px.
- Cabeçalho "Fominha para restaurantes" com o link "Entrar".
- Os campos quebram de linha em telas estreitas.

## Feats

Cada feat é verificável sozinha e depende da anterior.

1. **Feat 1: Cadastro que funciona de ponta a ponta.** Projeto Angular, Material, proxy, rotas, todos os campos, envio e cartão de sucesso.
   - O projeto é gerado em uma pasta temporária (`--skip-git`) e copiado para cá, unindo o `.gitignore` e preservando `CLAUDE.md`, `.claude/` e `docs/`.
   - Aceite: com a API no ar, dados válidos geram `201` e o cartão de sucesso.
2. **Feat 2: Validação e máscaras.**
   - Aceite: CNPJ `12.345.678/0001-90` mostra "CNPJ inválido" e nenhuma requisição é feita; `11.222.333/0001-81` é aceito; taxa `0` é aceita e `-1` não.
3. **Feat 3: Erros do servidor.**
   - Aceite: repetir o CNPJ marca o campo CNPJ; repetir o email marca o Email; com a API parada aparece o aviso geral e nada se perde.
4. **Feat 4: Fidelidade visual e acessibilidade.**
   - Aceite: comparação lado a lado com o mockup em 1280px; uso em 360px sem rolagem horizontal; formulário completo só pelo teclado; no envio inválido, o foco vai para o primeiro campo com erro.

## Verificação

- Testes: validadores, conversão da taxa, montagem do corpo e o tratamento de cada linha da tabela de respostas (`HttpTestingController`).
- Manual: `ng serve` com a API do `docker compose` do backend, usando dados descartáveis.

## Pendências e riscos

- **CNPJ alfanumérico:** o backend descarta tudo que não é dígito, então rejeita o novo formato com letras. A tela segue o backend; o ajuste é uma issue no `delivery-app-api`.
- **Identificação do `409`:** depende do texto de `detail`. Um código de erro estável na API evitaria quebra se o texto mudar.
- **Produção:** o proxy vale só em desenvolvimento. Será preciso servir front e API na mesma origem ou liberar CORS no backend.

# Plano 02: cadastro de entregador

Status: aprovado. Feat 5 implementada; feats 6 e 7 pendentes.

## Objetivo

Quem quer entregar cria o próprio acesso e o cadastro de entregador em uma tela. O cadastro nasce **pendente de aprovação** e indisponível.

Referências:

- Tela: `docs/Cadastro de entregador-html.zip` (`CadastroEntregador.dc.html`)
- Contrato: `POST /api/v1/entregadores` (público)
- Regras: repositório `juliherms/delivery-app-api`
- Padrões: plano `01-cadastro-restaurante.md` e suas feats

## Decisões

| Tema | Decisão |
|---|---|
| Veículo | Lista Moto, Bicicleta, Carro, sem opção pré-selecionada (a API aceita texto livre) |
| Sucesso | Cartão no lugar do formulário, como no restaurante; o painel lateral continua (não está no mockup) |
| Texto de abertura | "Preencha seus dados. O Admin confere e aprova o cadastro." O mockup promete um aviso que o sistema não envia |
| Item 3 do painel | "Aprovado, você pode ligar sua disponibilidade e começar a aceitar entregas." A aprovação não liga a disponibilidade sozinha |
| Código comum | Extraído do cadastro de restaurante antes (feat 5) |

Fora do escopo: login, disponibilidade, entregas e aviso de aprovação.

## Feats

1. **feat 5:** extrair o que é comum aos cadastros, sem mudar o comportamento.
2. **feat 6:** cadastro de entregador de ponta a ponta. Depende da feat 5.
3. **feat 7:** visual, painel lateral, celular e acessibilidade. Depende da feat 6.

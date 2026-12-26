# Plano 04: cadastro de cliente

Status: aprovado. Feats 11, 12 e 13 implementadas.

## Objetivo

Quem quer pedir cria a própria conta com os dados pessoais e o endereço de entrega, e entra pelo login que já existe.

Referências:

- Tela: `docs/Cadastro de cliente-html.zip` (`CadastroCliente.dc.html`)
- Contrato: `POST /api/v1/clientes` (público)
- Regras: repositório `juliherms/delivery-app-api`
- Padrões: planos 01, 02 e 03

## Contrato

Envia `nome`, `email`, `senha`, `cpf`, `telefone` e `endereco` (`logradouro`, `numero`, `complemento`, `bairro`, `cidade`, `uf`, `cep`).

| Resposta | Significado |
|---|---|
| `201` | Conta criada. Não vem token nem código |
| `400` | Erros por campo, como `endereco.cep` |
| `409` | `detail` "Email já cadastrado." ou "CPF já cadastrado." |

O email é único entre todos os perfis. O primeiro login do cliente pede o código de acesso enviado por email (plano 03).

## Decisões

| Tema | Decisão |
|---|---|
| Sucesso | Cartão "Conta criada" no lugar do formulário, com o botão "Entrar" (o mockup não o desenha) |
| Email repetido | Aviso no topo com o link "entre por aqui", como no mockup, diferente dos outros cadastros |
| CPF repetido | Erro no campo e o mesmo aviso no topo (decidido depois da feat 12: quem já tem conta recebe "CPF já cadastrado") |
| Telefone | Máscara e DDD: 10 ou 11 dígitos (a API só exige até 20 caracteres) |
| Rota | `/clientes/cadastro` |
| UF | As 27 (o mockup mostra 3) |
| Senha | Mesma regra, ajuda e mensagem dos outros cadastros |
| Textos sobre pedidos | Os do mockup, embora a tela de pedidos ainda não exista |
| Login | Ganha o link "Criar conta de cliente" |

Fora do escopo: consulta de CEP, "Meus dados" do cliente, mais de um endereço, pedidos e login automático depois do cadastro.

## Feats

1. **feat 11:** extrair o endereço do cadastro de restaurante, sem mudar o comportamento.
2. **feat 12:** cadastro de cliente de ponta a ponta. Depende da feat 11.
3. **feat 13:** visual, celular e acessibilidade. Depende da feat 12.

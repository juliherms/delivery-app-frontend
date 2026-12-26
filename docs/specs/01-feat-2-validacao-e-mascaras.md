# feat 2: validação e máscaras no cadastro de restaurante

Issue: #2

## Problema e resultado

Hoje a tela envia qualquer valor e o dono só descobre o erro na API. Ao fim desta feat, erros de preenchimento aparecem no próprio campo e nada inválido é enviado.

Plano: `docs/specs/01-cadastro-restaurante.md`.

## User stories

4. Como dono, vejo no campo o que está errado, antes de enviar.
5. Como dono, digito ou colo CNPJ e CEP e eles são formatados.
6. Como dono, informo a taxa no formato brasileiro.

## Decisões e escopo

O erro aparece quando o campo é tocado e abandonado, ou na tentativa de envio. Envio inválido não faz requisição. Campo obrigatório só com espaços é inválido.

| Campo | Regra | Mensagem |
|---|---|---|
| Nome do responsável, Nome do restaurante | obrigatório, até 120 | Campo obrigatório. |
| Email | obrigatório, formato, até 180 | Informe um email válido. |
| Senha | 8 a 72 | A senha deve ter de 8 a 72 caracteres. |
| CNPJ | 14 dígitos com verificadores corretos, não todos iguais | CNPJ inválido. |
| Taxa de entrega | mínimo 0, até 8 inteiros e 2 decimais | Informe um valor como 7,90. |
| CEP | 8 dígitos | CEP inválido. |
| Logradouro | obrigatório, até 150 | Campo obrigatório. |
| Número | obrigatório, até 20 | Campo obrigatório. |
| Complemento | opcional, até 100 | |
| Bairro, Cidade | obrigatório, até 100 | Campo obrigatório. |
| UF | obrigatória | Selecione a UF. |

Campo obrigatório vazio usa "Campo obrigatório.", exceto UF. Máscaras: CNPJ `00.000.000/0000-00` e CEP `00000-000`, próprias, sem biblioteca.

Fora do escopo: CNPJ alfanumérico (o backend ainda o rejeita), busca de endereço por CEP, mensagens da API (feat 3).

## Aceite

- [ ] CNPJ `12.345.678/0001-90` mostra "CNPJ inválido." e nenhuma requisição é feita.
- [ ] CNPJ `11222333000181` colado vira `11.222.333/0001-81` e é aceito.
- [ ] CEP `60115170` vira `60115-170`.
- [ ] Taxas aceitas: `0`, `7`, `7,9`, `7,90`, `7.90` (vale 7,90, não 790) e `1.234,56`.
- [ ] Taxas rejeitadas: `-1`, `7,999`, `1.000` (hoje é enviada como 1), `1.234`, `abc` e `123456789`.
- [ ] Enviar o formulário vazio marca todos os obrigatórios e não faz requisição.

## Verificação

- Testes dos validadores e máscaras com os exemplos acima, e pelo DOM para a ausência de requisição. Não pega posição do cursor na máscara.
- Manual: digitar, apagar no meio (Backspace e Delete) e colar em CNPJ e CEP.

## Bloqueada por

feat 1 (#1).

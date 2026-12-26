# feat 9: código de acesso do cliente

Issue: #16

## Problema e resultado

O cliente acerta a senha e a API responde com um desafio, não com o token. Ao fim desta feat, ele informa o código recebido por email e entra.

Plano: `docs/specs/03-login.md`.

## User stories

25. Como cliente, informo o código recebido por email e entro.
26. Como cliente, peço um novo código quando ele não chega ou vence.
27. Como cliente, volto para corrigir o email.

## Decisões e escopo

A etapa substitui o conteúdo do cartão, sem mudar de rota:

- Texto "Enviamos um código de 6 dígitos para {email}." com o email digitado.
- Campo "Código": só dígitos, exatamente 6; colar `123 456` vira `123456`; `inputmode="numeric"` e `autocomplete="one-time-code"`. Mensagem: "Informe os 6 dígitos do código."
- Botões "Confirmar", "Reenviar código" e "Voltar".

**Reenvio**

- Desabilitado por 60 segundos depois do login e de cada reenvio, com a contagem no rótulo ("Reenviar código (42 s)"). A contagem não é anunciada a cada segundo pelo leitor de tela.
- `200`: aviso "Enviamos um novo código." e o campo é limpo.
- `429`: "Aguarde um pouco para pedir um novo código." e a contagem recomeça.
- `401`: o desafio não vale mais; volta para email e senha com "Não foi possível reenviar o código. Entre novamente."
- `503`: "Não foi possível enviar o código de acesso. Tente novamente em instantes."; o código anterior continua valendo.

**Confirmação**

- `200`: cria a sessão como na feat 8 e vai para `/inicio`.
- `401`: "Código inválido ou expirado."; continua na etapa, com o foco no campo.
- Outra falha: "Não foi possível entrar. Tente novamente."

**Outros**

- `503` no primeiro passo: "Não foi possível enviar o código de acesso. Tente novamente em instantes.", mantendo email e senha.
- "Voltar" mantém o email e limpa a senha.
- O desafio fica só em memória: recarregar a página volta para email e senha.
- A API não diz quando as 5 tentativas acabaram; a pessoa descobre ao reenviar (`401`) e recomeça.

Remove a mensagem provisória de cliente da feat 8.

## Aceite

- [ ] Login de cliente mostra a etapa do código, sem criar sessão.
- [ ] O código certo envia `desafio` e `codigo` e leva a `/inicio` com "Cliente".
- [ ] `000000` errado mostra "Código inválido ou expirado." e permanece na etapa.
- [ ] Com 5 dígitos, nada é enviado.
- [ ] "Reenviar código" só habilita após 60 segundos; o código antigo deixa de valer e o novo funciona.
- [ ] Depois de 5 códigos errados, reenviar volta para email e senha com o aviso.
- [ ] "Voltar" mostra o email preenchido e a senha vazia.

## Verificação

- Testes pelo DOM com `HttpTestingController` e relógio falso: cada resposta e a contagem.
- Manual com a API no ar, um cliente descartável criado por `POST /clientes` e o código lido no Mailpit (porta 8025).

## Bloqueada por

feat 8 (#15).

# 0001: token de sessão em sessionStorage

Status: aceito.

## Contexto

A API entrega um JWT válido por 1 hora, sem renovação e sem logout no servidor. O frontend precisa mantê-lo entre recargas da página.

## Decisão

Guardar o token e o instante de vencimento em `sessionStorage`.

## Alternativas

- `localStorage`: valeria para todas as abas, mas deixaria a sessão aberta em computador compartilhado depois de fechar o navegador.
- Só em memória: expõe menos o token, mas cada recarga pediria login, e o cliente teria de receber outro código por email.

## Consequências

- Cada aba nova pede login.
- Um script injetado na página conseguiria ler o token.
- "Sair" apaga o token do navegador; ele continua válido na API até vencer.

# 0003: pedido repetido é contido no frontend, sem garantia

Status: aceito.

## Contexto

`POST /pedidos` não é idempotente: enviar duas vezes cria dois pedidos. Quando a resposta se perde (conexão caída, `5xx` ou sucesso ilegível), o frontend não sabe se o pedido existe. O backend ficou fora do escopo do plano 11.

## Decisão

Conferir antes de liberar o reenvio:

- Um envio por vez, mesmo saindo da tela e voltando.
- Só um `4xx` significa que nada foi registrado.
- Sem resposta conclusiva, procurar em `GET /pedidos` um pedido do mesmo restaurante, forma e total, criado a partir do envio (com 1 minuto de folga para o relógio do navegador).
- Se a conferência falhar, não liberar o envio; oferecer "Conferir de novo". A tentativa fica em `sessionStorage`, sem os dados do cartão, e o bloqueio resiste à recarga.

Isso reduz o risco de duplicar, mas não o elimina. **Só idempotência no backend resolve.**

## Alternativas

- Chave de idempotência no backend: o frontend enviaria um identificador por tentativa, e a API devolveria o mesmo pedido a um envio repetido. É a solução segura; exige mudar a API.
- Liberar o reenvio sem conferir: mais simples, mas duplica sempre que a resposta se perde depois de o pedido ser criado.
- Bloquear o reenvio até a pessoa confirmar por conta própria: quando a decisão foi tomada não havia "Meus pedidos" onde olhar. Hoje há (`/pedidos`), e a conferência continua sendo a escolha, por não depender de a pessoa lembrar de olhar.

## Consequências

O pedido ainda pode ser duplicado quando a resposta se perde e:

- o preço ou a taxa mudou entre abrir a tela e enviar, e o total não bate;
- o relógio do navegador está mais de 1 minuto adiantado;
- a conferência acontece antes de a API terminar de registrar o pedido.

Também quando há envio em outra aba, ou depois de fechar a aba com o resultado desconhecido: o bloqueio é de cada aba. No sentido contrário, um pedido igual feito em outra aba pode ser tomado pelo que se perdeu, e a tela diz que foi criado um pedido que não chegou.

Quando a API aceitar chave de idempotência, este registro deve ser substituído, e a conferência pela lista pode sair.

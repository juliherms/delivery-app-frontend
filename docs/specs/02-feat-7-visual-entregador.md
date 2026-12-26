# feat 7: visual e acessibilidade do cadastro de entregador

Issue: #11

## Problema e resultado

A tela funciona, mas precisa corresponder ao mockup, mostrar o que acontece depois do envio e ser usável no celular, pelo teclado e com leitor de tela.

Plano: `docs/specs/02-cadastro-entregador.md`. Tela: `CadastroEntregador.dc.html`.

## User stories

18. Como futuro entregador, sei o que acontece depois de enviar.
19. Como futuro entregador, faço o cadastro pelo celular.
20. Como futuro entregador, faço o cadastro só com teclado ou leitor de tela.

## Decisões e escopo

- Conteúdo com até 1120px: formulário em um cartão (título dentro dele, base 520px) e painel lateral (base 300px) ao lado; em telas estreitas o painel vai para baixo.
- Painel "Depois de enviar": Situação "Pendente de aprovação"; Disponível para entregas "Não" (chip `#EDE0DC` sobre texto `#3F302C`); e a lista:
  1. Você já pode entrar com email e senha.
  2. O Admin confere seus dados e aprova o cadastro.
  3. Aprovado, você pode ligar sua disponibilidade e começar a aceitar entregas.
- O painel continua visível junto ao cartão de sucesso.
- Cores, botões, campos, foco e campos obrigatórios como na feat 4.
- Diferenças aceitas: textos ajustados (ver plano), veículo sem pré-seleção e o logotipo não é link.

## Aceite

- [ ] Em 1280px, comparação com o mockup sem diferença fora das aceitas.
- [ ] Em 360px não há rolagem horizontal e o painel fica abaixo do formulário.
- [ ] Cadastro completo só pelo teclado, com foco visível.
- [ ] No envio inválido o foco vai para o primeiro campo com erro; no sucesso, para o título do cartão.
- [ ] Um erro que aparece ao sair de um campo não faz o clique em "Enviar cadastro" se perder.
- [ ] O aviso geral e o cartão de sucesso são anunciados pelo leitor de tela.

## Verificação

- Testes de foco e campos obrigatórios; capturas em 1280px e 360px contra o mockup.
- Precisa de revisão humana: comparação visual e leitor de tela.

## Bloqueada por

feat 6 (#10).

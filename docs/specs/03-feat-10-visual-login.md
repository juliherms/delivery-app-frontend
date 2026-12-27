# feat 10: visual e acessibilidade do login

Issue: #17

## Problema e resultado

O login funciona, mas precisa corresponder ao mockup e ser usável no celular, pelo teclado e com leitor de tela.

Plano: `docs/specs/03-login.md`. Tela: `Main.dc.html`.

## User stories

28. Como usuário, vejo a tela de entrada com a identidade do Fominha.
29. Como usuário, entro pelo celular.
30. Como usuário, entro só com teclado ou leitor de tela.

## Decisões e escopo

- Duas colunas: painel da marca (fundo `#A33A12`, base 460px) e cartão (até 440px, base 560px); em telas estreitas o painel vai para cima.
- Painel: "Fominha", título "Comida boa, pedido simples.", "Peça nos restaurantes da sua cidade e acompanhe cada etapa, do aceite ao pedido pronto." e "Pague em dinheiro, PIX ou cartão."
- Cartão: título "Entrar", "Use o email e a senha do seu cadastro. Clientes, restaurantes, entregadores e Admin entram por aqui.", aviso com ícone (fundo `#FFDAD6`, texto `#410002`), botão na largura toda e os links abaixo de uma divisória.
- A etapa do código usa o mesmo cartão e os mesmos estilos.
- Cores, campos, botões, foco e campos obrigatórios como nas outras telas.
- A página inicial provisória não tem desenho: só legível e usável.
- Diferenças aceitas: texto de pagamento, sem o link de cadastro de cliente e o aviso aparece só quando há erro. Desde a issue #33, 28px entre Email e Senha em vez de 24px, para o rótulo não encostar na mensagem de erro.

## Aceite

- [ ] Em 1280px, comparação com o mockup sem diferença fora das aceitas.
- [ ] Em 360px e 320px não há rolagem horizontal nem texto sobreposto.
- [ ] Login completo, inclusive a etapa do código, só pelo teclado e com foco visível.
- [ ] Ao trocar de etapa o foco vai para o campo da etapa; no envio inválido, para o primeiro campo com erro.
- [ ] Os avisos de erro e de reenvio são anunciados pelo leitor de tela.
- [ ] Um erro que aparece ao sair de um campo não faz o clique em "Entrar" se perder.

## Verificação

- Testes de foco e campos obrigatórios; capturas em 1280px e 360px contra o mockup.
- Precisa de revisão humana: comparação visual e leitor de tela.

## Bloqueada por

feat 9 (#16).

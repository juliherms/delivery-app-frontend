# feat 11: extrair o endereço dos cadastros

Issue: #21

## Problema e resultado

O cadastro de cliente pede o mesmo endereço do restaurante, hoje preso na tela do restaurante. Ao fim desta feat, o bloco de endereço é reutilizável e o cadastro de restaurante **funciona e aparece exatamente como antes**.

Plano: `docs/specs/04-cadastro-cliente.md`.

## User stories

31. Como dono de restaurante, continuo me cadastrando sem perceber nenhuma mudança.
32. Como mantenedor, corrijo o endereço dos cadastros em um só lugar.

## Decisões e escopo

Passam a ser compartilhados:

- os campos CEP, Logradouro, Número, Complemento, Bairro, Cidade e UF, com validações, máscara, limites e a lista de UFs;
- a montagem do objeto `endereco` do envio (textos sem espaços nas pontas; complemento vazio não é enviado);
- o mapa `endereco.*` para os campos da tela, usado nos erros da API.

O título da seção e o texto abaixo dele continuam em cada tela.

Fora do escopo: qualquer mudança visual ou de comportamento, o cadastro de cliente e consulta de CEP.

## Aceite

- [ ] Os testes atuais passam sem alterar o que eles verificam.
- [ ] Capturas do cadastro de restaurante em 1280px e 360px, com e sem erros, iguais às de antes.
- [ ] Cadastro real de restaurante com `201` e com um erro de endereço vindo da API no campo certo.
- [ ] Erro no envio continua focando o primeiro campo com erro na ordem da tela, inclusive dentro do endereço.
- [ ] `ng build` sem avisos, inclusive de orçamento de estilos.

## Verificação

- Testes pelo DOM da tela do restaurante: pegam regressão de comportamento, não de aparência.
- Capturas antes e depois: pegam regressão visual.

## Bloqueada por

Nada.

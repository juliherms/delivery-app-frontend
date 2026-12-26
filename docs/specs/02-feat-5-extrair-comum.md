# feat 5: extrair o que é comum aos cadastros

Issue: #9

## Problema e resultado

O cadastro de entregador repete cabeçalho, erros, foco e estilos do cadastro de restaurante, hoje presos na tela do restaurante. Ao fim desta feat, essas partes são reutilizáveis e o cadastro de restaurante **funciona e aparece exatamente como antes**.

Plano: `docs/specs/02-cadastro-entregador.md`.

## User stories

13. Como dono de restaurante, continuo me cadastrando sem perceber nenhuma mudança.
14. Como mantenedor, corrijo um comportamento dos cadastros em um só lugar.

## Decisões e escopo

Passam a ser compartilhados:

- cabeçalho com logotipo, público ("para restaurantes") e link "Entrar";
- mensagem de erro do campo e foco no primeiro campo com erro, na ordem da tela;
- interpretação dos erros da API, recebendo de cada tela o mapa de campos e os conflitos (`409`);
- regra de não aplicar o erro a um campo editado durante o envio;
- estilos de cartão, linhas de campos, aviso, erro geral, ações e sucesso.

Os validadores, a máscara e a leitura de valor já estão em `shared/`.

Fora do escopo: qualquer mudança visual ou de comportamento, o cadastro de entregador e um formulário genérico montado por configuração.

## Aceite

- [ ] Os 68 testes atuais passam sem alterar o que eles verificam.
- [ ] Capturas do cadastro de restaurante em 1280px e 360px, com e sem erros, iguais às de antes.
- [ ] Cadastro real com `201`, CNPJ repetido no campo e aviso geral com a API fora do ar.
- [ ] `ng build` sem avisos, inclusive de orçamento de estilos.

## Verificação

- Testes pelo DOM da tela do restaurante: pegam regressão de comportamento, não de aparência.
- Capturas antes e depois: pegam regressão visual.

## Bloqueada por

Nada.

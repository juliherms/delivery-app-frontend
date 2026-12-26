# feat 13: visual e acessibilidade do cadastro de cliente

Issue: #23

## Problema e resultado

O cadastro funciona, mas precisa corresponder ao mockup e ser usável no celular, pelo teclado e com leitor de tela.

Plano: `docs/specs/04-cadastro-cliente.md`. Tela: `CadastroCliente.dc.html`.

## User stories

37. Como futuro cliente, vejo a tela com a identidade do Fominha.
38. Como futuro cliente, me cadastro pelo celular.
39. Como futuro cliente, me cadastro só com teclado ou leitor de tela.

## Decisões e escopo

- Cabeçalho com "Fominha", sem "para …", e "Já tem conta? Entrar". O logotipo não é link, como nos outros cadastros.
- Coluna única de até 880px, sem painel lateral, com dois cartões e as ações à direita.
- CPF já cadastrado: além do erro no campo, o aviso no topo "Já existe uma conta com este CPF. Se for você, entre por aqui.", com o foco nele.
- Aviso de email repetido com ícone (fundo `#FFDAD6`, texto `#410002`), acima do primeiro cartão.
- Cores, campos, botões, foco e campos obrigatórios como nas outras telas.
- O cartão de sucesso segue o dos outros cadastros.
- Diferenças aceitas: logotipo sem link, textos de ajuda e de erro da senha iguais aos dos outros cadastros, aviso só quando há conflito, 28px entre as linhas de campos em vez de 24px (com 24px o rótulo encosta na mensagem de erro de cima).

## Aceite

- [ ] Em 1280px, comparação com o mockup sem diferença fora das aceitas.
- [ ] Em 360px e 320px não há rolagem horizontal nem texto sobreposto, inclusive a ajuda do Email e os erros.
- [ ] Cadastro completo só pelo teclado, inclusive a UF, com foco visível.
- [ ] No envio inválido o foco vai para o primeiro campo com erro, na ordem da tela.
- [ ] CPF repetido marca o campo, mostra o aviso com o link e leva o foco ao aviso.
- [ ] O aviso de email repetido e o resultado do cadastro são anunciados pelo leitor de tela.
- [ ] Um erro que aparece ao sair de um campo não faz o clique em "Criar conta" se perder.

## Verificação

- Testes de foco e campos obrigatórios; capturas em 1280px e 360px contra o mockup.
- Precisa de revisão humana: comparação visual e leitor de tela.

## Bloqueada por

feat 12 (#22).

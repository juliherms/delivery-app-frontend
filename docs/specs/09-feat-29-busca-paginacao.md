# feat 29: busca por nome e cidade, com paginação

Issue: #60

## Problema e resultado

A lista mostra só os 20 primeiros nomes. Ao fim desta feat, a pessoa busca por nome ou cidade e percorre as páginas.

Plano: `docs/specs/09-restaurantes-publico.md`. Tela: `Restaurantes.dc.html`.

## User stories

96. Como visitante, busco um restaurante pelo nome.
97. Como visitante, busco os restaurantes de uma cidade.
98. Como visitante, percorro as páginas quando há muitos resultados.
99. Como visitante, uso o botão voltar e compartilho o link de uma busca.

## Decisões e escopo

- Campos "Nome do restaurante" e "Cidade", começando vazios, e botão "Buscar", num formulário de busca. A busca acontece ao clicar ou apertar Enter, não a cada letra.
- Texto sob o título: "Busque pelo nome ou pela cidade. Acentos e maiúsculas não importam.". Quem ignora acentos e maiúsculas é a API; a tela envia o texto digitado.
- Espaços nas pontas são removidos; campo vazio não vai na consulta. Preencher os dois restringe pelos dois.
- O endereço guarda a busca: `/?nome=pizza&cidade=fortaleza&pagina=2`. `pagina` começa em 1 (a API, em 0). A tela segue o endereço: abrir o link, voltar e avançar refazem a consulta e preenchem os campos.
- Buscar volta à página 1. `pagina` inválida vale 1; além do fim vai para a última.
- Rodapé: "Itens por página: 20", "1–20 de 47" e os botões "Página anterior" e "Próxima página", desativados nas pontas. Sem resultados, o rodapé some.
- Busca sem resultado: "Nenhum restaurante encontrado." (sem busca, vale a mensagem da feat 28). Os campos continuam na tela.
- A resposta de uma busca anterior nunca substitui a da atual.
- Fora: filtro "só abertos", sugestões enquanto digita, lista de cidades.

## Aceite

- [ ] Buscar "pizza" em "fortaleza" consulta com `nome=pizza&cidade=fortaleza&page=0&size=20` e o endereço mostra os dois.
- [ ] Digitar sem enviar não consulta.
- [ ] Na página 2, uma nova busca volta à página 1.
- [ ] Depois de buscar "pizza" e então "sushi", voltar mostra "pizza" no campo e os resultados dele.
- [ ] Abrir `/?pagina=9` com 21 resultados mostra a página 2.
- [ ] Buscar "a" e logo "b", respondendo "a" por último, mostra os resultados de "b".
- [ ] Apagar os campos e buscar volta a listar todos.

## Verificação

- Testes pelo DOM e pelo endereço: parâmetros da consulta, voltar, página fora do intervalo e respostas fora de ordem. Não pegam contrato divergente.
- Manual com a API no ar: acentos e maiúsculas ("praca" acha "Praça").

## Bloqueada por

feat 28 (#59).

import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { LiveAnnouncer } from '@angular/cdk/a11y';
import { OverlayContainer } from '@angular/cdk/overlay';
import { routes } from '../../app.routes';
import { provideApi } from '../../core/api/provide-api';
import { Sessao } from '../../core/auth/sessao';

function token(grupo: string): string {
  const corpo = btoa(JSON.stringify({ email: 'ana@exemplo.com', groups: [grupo] })).replace(
    /=+$/,
    '',
  );
  return `cabecalho.${corpo}.assinatura`;
}

const CLIENTE = token('CLIENTE');
const ENTREGADOR = token('ENTREGADOR');

const restaurante = (nome: string, aberto = true, taxaEntrega = 7.9) => ({
  codigo: nome,
  nome,
  cidade: 'Fortaleza',
  uf: 'CE',
  taxaEntrega,
  aberto,
});

const DOIS = [restaurante('Bella Pizza'), restaurante('Cantina do Carlos', false, 4)];

describe('Lista pública de restaurantes', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideApi(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    TestBed.inject(OverlayContainer).ngOnDestroy();
    http.verify();
  });

  const url = () => TestBed.inject(Router).url;
  const estabilizar = () => harness.fixture.whenStable();
  const tela = () => harness.routeNativeElement!;
  const limpo = (e: Element) => e.textContent!.replace(/\s+/g, ' ').trim();
  const texto = () => limpo(tela());
  const cartoes = () => [...tela().querySelectorAll('li')];
  const cabecalho = () =>
    [...tela().querySelectorAll('header a, header button')].map((e) => limpo(e));
  const lista = () => http.expectOne((r) => r.url === '/api/v1/restaurantes');
  const nomeDoCliente = () => http.expectOne('/api/v1/clientes/me');

  async function abrir(jwt?: string, caminho = '/') {
    if (jwt) TestBed.inject(Sessao).iniciar({ token: jwt, expiresIn: 3600 });
    await harness.navigateByUrl(caminho);
    await estabilizar();
  }

  async function responder(content: object[] = DOIS, total = content.length) {
    lista().flush({ content, page: 0, size: 20, totalElements: total });
    await estabilizar();
  }

  async function clicar(nome: string) {
    [...document.querySelectorAll<HTMLElement>('button, a')]
      .find((e) => limpo(e) === nome)!
      .click();
    await estabilizar();
  }

  it('mostra os restaurantes ao visitante, sem token', async () => {
    await abrir();
    const pedido = lista();
    expect(pedido.request.headers.has('Authorization')).toBe(false);
    expect(pedido.request.params.get('page')).toBe('0');
    expect(pedido.request.params.get('size')).toBe('20');
    expect(texto()).toContain('Carregando restaurantes…');
    pedido.flush({ content: DOIS, page: 0, size: 20, totalElements: 21 });
    await estabilizar();

    expect(url()).toBe('/');
    expect(limpo(tela().querySelector('h1')!)).toBe('Onde vamos pedir hoje?');
    expect(limpo(tela().querySelector('h2')!)).toBe('21 restaurantes encontrados');
    expect(cartoes().map((c) => limpo(c.querySelector('h3')!))).toEqual([
      'Bella Pizza',
      'Cantina do Carlos',
    ]);
    expect(limpo(cartoes()[0])).toContain('Fortaleza/CE · Entrega R$ 7,90');
    expect(limpo(cartoes()[0])).toContain('Aberto');
    expect(limpo(cartoes()[1])).toContain('Fechado agora');
    // O cartão inteiro leva ao cardápio, mesmo o fechado.
    expect(cartoes().map((c) => c.querySelector('a')!.getAttribute('href'))).toEqual([
      '/restaurantes/Bella%20Pizza',
      '/restaurantes/Cantina%20do%20Carlos',
    ]);
  });

  it('dá a todo cartão a imagem padrão, decorativa', async () => {
    await abrir();
    await responder();

    const imagens = cartoes().map((c) => c.querySelector('img')!);
    expect(imagens.map((i) => [i.getAttribute('src'), i.getAttribute('alt')])).toEqual([
      ['restaurante-padrao.webp', ''],
      ['restaurante-padrao.webp', ''],
    ]);
  });

  it('diz "Entrega grátis" quando a taxa é zero', async () => {
    await abrir();
    await responder([restaurante('Nori Sushi', true, 0)]);

    expect(limpo(cartoes()[0])).toContain('Fortaleza/CE · Entrega grátis');
    expect(limpo(cartoes()[0])).not.toContain('R$');
  });

  it('o link "Ir para a busca" leva o foco ao campo do nome, sem sair da tela', async () => {
    await abrir(undefined, '/?cidade=recife');
    await responder();
    await clicar('Ir para a busca');

    expect(document.activeElement).toBe(tela().querySelector('input[formcontrolname=nome]'));
    expect(url()).toBe('/?cidade=recife');
  });

  it('leva o visitante de "Criar conta" para o cadastro de cliente', async () => {
    await abrir();
    await responder();
    await clicar('Criar conta');

    expect(url()).toBe('/clientes/cadastro');
  });

  it('diz o total no singular', async () => {
    await abrir();
    await responder([DOIS[0]]);

    expect(texto()).toContain('1 restaurante encontrado');
  });

  it('avisa quando não há restaurantes', async () => {
    await abrir();
    await responder([]);

    expect(texto()).toContain('Nenhum restaurante disponível no momento.');
    expect(texto()).not.toContain('encontrado');
  });

  it('mostra a falha e tenta de novo, com o foco no título', async () => {
    await abrir();
    lista().flush({}, { status: 500, statusText: 'x' });
    await estabilizar();

    expect(limpo(tela().querySelector('[role=alert]')!)).toBe(
      'Não foi possível carregar os restaurantes.',
    );
    await clicar('Tentar novamente');
    expect(document.activeElement).toBe(tela().querySelector('h1'));
    await responder();
    expect(cartoes().length).toBe(2);
  });

  it('oferece ao visitante a lista e o login', async () => {
    await abrir();
    await responder();

    expect(cabecalho()).toEqual(['Restaurantes', 'Entrar', 'Criar conta']);
    expect(tela().querySelector('header a[aria-current=page]')!.textContent!.trim()).toBe(
      'Restaurantes',
    );
    await clicar('Entrar');
    expect(url()).toBe('/entrar');
  });

  it('mostra ao cliente a conta, o nome e o "Sair", que fica na lista', async () => {
    await abrir(CLIENTE);
    nomeDoCliente().flush({ nome: 'Ana Souza' });
    await responder();

    expect(cabecalho()).toEqual(['Restaurantes', 'Meus pedidos', 'Minha conta', 'AAna Souza']);
    await clicar('AAna Souza');
    await clicar('Sair');

    expect(url()).toBe('/');
    expect(sessionStorage.length).toBe(0);
    expect(cabecalho()).toEqual(['Restaurantes', 'Entrar', 'Criar conta']);
    expect(cartoes().length).toBe(2);
  });

  it('mantém o menu do cliente se o nome não vier', async () => {
    await abrir(CLIENTE);
    nomeDoCliente().flush({}, { status: 500, statusText: 'x' });
    await responder();

    expect(cabecalho()).toEqual(['Restaurantes', 'Meus pedidos', 'Minha conta', 'CCliente']);
    expect(cartoes().length).toBe(2);
  });

  it('com 401 na consulta do nome, vai para o login', async () => {
    await abrir(CLIENTE);
    nomeDoCliente().flush({}, { status: 401, statusText: 'x' });
    await estabilizar();

    expect(url()).toBe('/entrar');
    lista();
  });

  it('dá ao entregador só o "Sair"', async () => {
    await abrir(ENTREGADOR);
    await responder();

    expect(cabecalho()).toEqual(['Restaurantes', 'Sair']);
    await clicar('Sair');
    expect(url()).toBe('/');
    expect(cabecalho()).toEqual(['Restaurantes', 'Entrar', 'Criar conta']);
  });

  it('trata a sessão vencida como visitante', async () => {
    TestBed.inject(Sessao).iniciar({ token: CLIENTE, expiresIn: -1 });
    await abrir();
    await responder();

    expect(url()).toBe('/');
    expect(cabecalho()).toEqual(['Restaurantes', 'Entrar', 'Criar conta']);
  });

  it.each([
    ['RESTAURANTE', '/meu-restaurante'],
    ['ADMIN', '/admin/restaurantes'],
  ])('leva o perfil %s para a própria área', async (grupo, area) => {
    await abrir(token(grupo));

    expect(url()).toBe(area);
    http.match(() => true);
  });

  it('"Sair" desiste da consulta do nome, para um 401 atrasado não levar ao login', async () => {
    await abrir(CLIENTE);
    const nome = nomeDoCliente();
    await responder();
    await clicar('CCliente');
    await clicar('Sair');

    expect(nome.cancelled).toBe(true);
    expect(url()).toBe('/');
  });

  it('mantém "Restaurantes" como atual com parâmetros no endereço', async () => {
    await abrir(undefined, '/?utm_source=x');
    await responder();

    expect(tela().querySelector('header a[aria-current=page]')).not.toBeNull();
  });

  it('leva o endereço desconhecido para a lista', async () => {
    await abrir(undefined, '/qualquer-coisa');
    await responder();

    expect(url()).toBe('/');
  });

  it('leva o cliente de "Minha conta" para a lista', async () => {
    await abrir(CLIENTE, '/minha-conta');
    nomeDoCliente().flush({}, { status: 500, statusText: 'x' });
    await estabilizar();
    await clicar('Restaurantes');

    expect(url()).toBe('/');
    nomeDoCliente().flush({ nome: 'Ana Souza' });
    await responder();
  });

  describe('busca e paginação', () => {
    const campo = (nome: 'nome' | 'cidade') =>
      tela().querySelector<HTMLInputElement>(`input[formcontrolname=${nome}]`)!;
    const seta = (rotulo: string) =>
      [...tela().querySelectorAll('button')].find((b) => limpo(b) === rotulo)!;
    const muitos = (n: number) => Array.from({ length: n }, (_, i) => restaurante(`R ${i}`));
    const parametros = () => {
      const pedido = lista();
      return {
        pedido,
        ...Object.fromEntries(
          pedido.request.params.keys().map((k) => [k, pedido.request.params.get(k)]),
        ),
      } as Record<string, string> & { pedido: ReturnType<typeof lista> };
    };

    function digitar(nome: 'nome' | 'cidade', valor: string) {
      campo(nome).value = valor;
      campo(nome).dispatchEvent(new Event('input'));
    }

    async function buscar(nome: string, cidade = '') {
      digitar('nome', nome);
      digitar('cidade', cidade);
      await clicar('Buscar');
    }

    async function devolver(
      pedido: ReturnType<typeof lista>,
      content: object[],
      total = content.length,
    ) {
      pedido.flush({
        content,
        page: Number(pedido.request.params.get('page')),
        size: 20,
        totalElements: total,
      });
      await estabilizar();
    }

    it('tem o formulário de busca, vazio', async () => {
      await abrir();
      await responder();

      expect(tela().querySelector('form[role=search]')).not.toBeNull();
      expect([campo('nome').value, campo('cidade').value]).toEqual(['', '']);
      expect([campo('nome').placeholder, campo('cidade').placeholder]).toEqual([
        'Digite o nome',
        'Digite a cidade',
      ]);
    });

    it('busca só ao enviar, pelos dois campos, sem espaços nas pontas', async () => {
      await abrir();
      await responder();
      digitar('nome', ' Pizza ');
      await estabilizar();
      http.expectNone((r) => r.url === '/api/v1/restaurantes');

      await buscar(' Pizza ', 'fortaleza');
      const { pedido, ...enviados } = parametros();
      expect(enviados).toEqual({ nome: 'Pizza', cidade: 'fortaleza', page: '0', size: '20' });
      expect(url()).toBe('/?nome=Pizza&cidade=fortaleza');
      await devolver(pedido, DOIS);
    });

    it('o endereço manda: preenche os campos e consulta a página', async () => {
      await abrir(undefined, '/?nome=pizza&cidade=recife&pagina=2');
      const { pedido, ...enviados } = parametros();
      expect(enviados).toEqual({ nome: 'pizza', cidade: 'recife', page: '1', size: '20' });
      await devolver(pedido, [DOIS[0]], 21);

      expect([campo('nome').value, campo('cidade').value]).toEqual(['pizza', 'recife']);
      expect(texto()).toContain('21–21 de 21');
    });

    it('percorre as páginas, mantendo o foco no botão, e uma nova busca volta à primeira', async () => {
      await abrir();
      await responder(muitos(20), 41);
      expect(texto()).toContain('1–20 de 41');
      expect(seta('Anterior').getAttribute('aria-disabled')).toBe('true');

      seta('Próxima').focus();
      seta('Próxima').click();
      await estabilizar();
      // Enquanto carrega, um segundo clique não pula outra página.
      seta('Próxima').click();
      await estabilizar();
      const { pedido, page } = parametros();
      expect(page).toBe('1');
      expect(url()).toBe('/?pagina=2');
      await devolver(pedido, muitos(20), 41);
      expect(texto()).toContain('21–40 de 41');
      expect(document.activeElement).toBe(seta('Próxima'));

      await buscar('sushi');
      const nova = parametros();
      expect(nova['page']).toBe('0');
      expect(url()).toBe('/?nome=sushi');
      await devolver(nova.pedido, DOIS);
    });

    it('voltar refaz a busca anterior e preenche o campo', async () => {
      // Sem a navegação inicial, o roteador não escuta o histórico.
      TestBed.inject(Router).setUpLocationChangeListener();
      await abrir();
      await responder();
      await buscar('pizza');
      await devolver(parametros().pedido, [DOIS[0]]);
      await buscar('sushi');
      await devolver(parametros().pedido, [DOIS[1]]);

      TestBed.inject(Location).back();
      await vi.waitFor(() => expect(url()).toBe('/?nome=pizza'));
      await estabilizar();
      const { pedido, nome } = parametros();
      expect(nome).toBe('pizza');
      await devolver(pedido, [DOIS[0]]);
      expect(campo('nome').value).toBe('pizza');
    });

    it('trocar de página pelo rodapé preserva o que está sendo digitado', async () => {
      await abrir();
      await responder(muitos(20), 41);
      digitar('nome', 'abc');
      seta('Próxima').click();
      await estabilizar();
      await devolver(parametros().pedido, muitos(20), 41);

      expect(campo('nome').value).toBe('abc');
    });

    it('o link "Restaurantes" limpa o que foi digitado junto com o endereço', async () => {
      await abrir(undefined, '/?pagina=2');
      await devolver(parametros().pedido, [DOIS[0]], 21);
      digitar('nome', 'abc');
      tela().querySelector<HTMLAnchorElement>('header a[href="/"]')!.click();
      await estabilizar();
      await devolver(parametros().pedido, DOIS);

      expect(url()).toBe('/');
      expect(campo('nome').value).toBe('');
    });

    it('não desfaz a ida a outra tela para corrigir a página', async () => {
      await abrir(undefined, '/?pagina=9');
      const { pedido } = parametros();
      const router = TestBed.inject(Router);
      // A resposta chega com a navegação para o login ainda em andamento.
      const ida = router.navigateByUrl('/entrar');
      pedido.flush({ content: [], page: 8, size: 20, totalElements: 21 });
      await ida;
      await estabilizar();

      expect(url()).toBe('/entrar');
    });

    it('a resposta de uma busca anterior não substitui a da atual', async () => {
      await abrir();
      await responder();
      await buscar('a');
      const a = parametros().pedido;
      await buscar('b');

      expect(a.cancelled).toBe(true);
      await devolver(parametros().pedido, [DOIS[1]]);
      expect(cartoes().map((c) => limpo(c.querySelector('h3')!))).toEqual(['Cantina do Carlos']);
    });

    it('apagar os campos e buscar lista todos', async () => {
      await abrir(undefined, '/?nome=pizza');
      await devolver(parametros().pedido, [DOIS[0]]);
      await buscar('');
      const { pedido, ...enviados } = parametros();

      expect(enviados).toEqual({ page: '0', size: '20' });
      expect(url()).toBe('/');
      await devolver(pedido, DOIS);
    });

    it('buscar de novo a mesma coisa consulta outra vez', async () => {
      await abrir();
      await responder();
      await clicar('Buscar');

      await devolver(parametros().pedido, DOIS);
    });

    it('sem resultado, diz que nada foi encontrado e mantém a busca', async () => {
      await abrir(undefined, '/?nome=xyz');
      await devolver(parametros().pedido, []);

      expect(texto()).toContain('Nenhum restaurante encontrado.');
      expect(texto()).not.toContain('disponível no momento');
      expect(tela().querySelector('nav[aria-label="Paginação"]')).toBeNull();
      expect(campo('nome').value).toBe('xyz');
    });

    it('além do fim, vai para a última página', async () => {
      await abrir(undefined, '/?pagina=9');
      await devolver(parametros().pedido, [], 21);
      const { pedido, page } = parametros();
      expect(page).toBe('1');
      await devolver(pedido, [DOIS[0]], 21);

      expect(url()).toBe('/?pagina=2');
    });

    for (const pagina of ['0', '-1', 'abc', '1.5']) {
      it(`trata pagina=${pagina} como a primeira`, async () => {
        await abrir(undefined, `/?pagina=${pagina}`);
        const { pedido, page } = parametros();

        expect(page).toBe('0');
        await devolver(pedido, DOIS);
      });
    }

    it('numa falha, mantém os campos e tenta a mesma busca', async () => {
      await abrir(undefined, '/?cidade=recife');
      parametros().pedido.flush({}, { status: 500, statusText: 'x' });
      await estabilizar();
      expect(campo('cidade').value).toBe('recife');

      await clicar('Tentar novamente');
      const { pedido, cidade } = parametros();
      expect(cidade).toBe('recife');
      await devolver(pedido, DOIS);
    });
  });

  describe('acessibilidade', () => {
    const espiar = () => vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');
    const ditos = (a: ReturnType<typeof espiar>) => a.mock.calls.map((c) => c[0]);
    const muitos = (n: number) => Array.from({ length: n }, (_, i) => restaurante(`R ${i}`));
    const seta = (rotulo: string) =>
      [...tela().querySelectorAll('button')].find((b) => limpo(b) === rotulo)!;
    const titulo = () => tela().querySelector('h1');
    const pagina = (page: number, content: object[], totalElements: number) => ({
      content,
      page,
      size: 20,
      totalElements,
    });

    it('anuncia o carregamento e a quantidade, a cada busca e página', async () => {
      const anunciar = espiar();
      await abrir();
      expect(ditos(anunciar)).toEqual(['Carregando restaurantes…']);
      await responder(muitos(20), 21);
      expect(ditos(anunciar).at(-1)).toBe('21 restaurantes encontrados, mostrando 1 a 20.');

      seta('Próxima').click();
      await estabilizar();
      expect(ditos(anunciar).at(-1)).toBe('Carregando restaurantes…');
      lista().flush(pagina(1, [DOIS[0]], 21));
      await estabilizar();
      expect(ditos(anunciar).at(-1)).toBe('21 restaurantes encontrados, mostrando 21 a 21.');

      await clicar('Buscar');
      await responder([]);
      expect(ditos(anunciar).at(-1)).toBe('Nenhum restaurante disponível no momento.');
    });

    it('com tudo numa página, anuncia só a quantidade', async () => {
      const anunciar = espiar();
      await abrir();
      await responder();

      expect(ditos(anunciar).at(-1)).toBe('2 restaurantes encontrados.');
    });

    it('numa falha ao trocar de página, leva o foco ao título', async () => {
      await abrir();
      await responder(muitos(20), 21);
      seta('Próxima').focus();
      seta('Próxima').click();
      await estabilizar();
      lista().flush({}, { status: 500, statusText: 'x' });
      await estabilizar();

      expect(document.activeElement).toBe(titulo());
    });

    it('numa falha da busca, o foco fica no botão', async () => {
      await abrir();
      await responder();
      const buscar = tela().querySelector<HTMLButtonElement>('button[type=submit]')!;
      buscar.focus();
      buscar.click();
      await estabilizar();
      lista().flush({}, { status: 500, statusText: 'x' });
      await estabilizar();

      expect(document.activeElement).toBe(buscar);
    });

    it('depois de "Sair", leva o foco ao título', async () => {
      await abrir(ENTREGADOR);
      await responder();
      [...tela().querySelectorAll<HTMLButtonElement>('header button')][0].focus();
      await clicar('Sair');

      expect(document.activeElement).toBe(titulo());
    });

    it('uma falha rápida não deixa o "Carregando" ser dito depois dela', async () => {
      await abrir();
      lista().flush({}, { status: 500, statusText: 'x' });
      await estabilizar();
      // O anunciador só escreve depois de um intervalo.
      await new Promise((ok) => setTimeout(ok, 200));

      expect(document.querySelector('.cdk-live-announcer-element')!.textContent).toBe('');
    });

    it('não puxa o foco de quem não estava em nada quando falha', async () => {
      await abrir();
      lista().flush({}, { status: 500, statusText: 'x' });
      await estabilizar();

      expect(document.activeElement).toBe(document.body);
    });

    it('se o rodapé some num resultado vazio, leva o foco ao título', async () => {
      await abrir(undefined, '/?nome=a');
      await responder(muitos(20), 21);
      seta('Próxima').focus();
      await clicar('Buscar');
      await responder([]);

      expect(document.activeElement).toBe(titulo());
    });

    it('depois de "Sair" pelo menu do cliente, leva o foco ao título', async () => {
      await abrir(CLIENTE);
      nomeDoCliente().flush({ nome: 'Ana Souza' });
      await responder();
      await clicar('AAna Souza');
      await clicar('Sair');

      expect(document.activeElement).toBe(titulo());
    });

    it('não anuncia o carregamento de novo ao corrigir a página', async () => {
      const anunciar = espiar();
      await abrir(undefined, '/?pagina=9');
      lista().flush(pagina(8, [], 21));
      await estabilizar();
      lista().flush(pagina(1, [DOIS[0]], 21));
      await estabilizar();

      expect(ditos(anunciar)).toEqual([
        'Carregando restaurantes…',
        '21 restaurantes encontrados, mostrando 21 a 21.',
      ]);
    });

    it('nomeia a paginação', async () => {
      await abrir();
      await responder();

      expect(tela().querySelector('nav[aria-label="Paginação"]')).not.toBeNull();
    });

    it('é lida como lista', async () => {
      await abrir();
      await responder();

      expect(tela().querySelector('ul')!.getAttribute('role')).toBe('list');
    });
  });
});

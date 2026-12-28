import { OverlayContainer } from '@angular/cdk/overlay';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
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

const URL_CARDAPIO = '/api/v1/restaurantes/r1/cardapio';
const RESTAURANTE = {
  codigo: 'r1',
  nome: 'Cantina do Carlos',
  cidade: 'Fortaleza',
  uf: 'CE',
  taxaEntrega: 7.9,
  aberto: true,
};
const CARDAPIO = {
  restaurante: RESTAURANTE,
  categorias: [
    {
      codigo: 'c1',
      nome: 'Massas',
      ordemExibicao: 1,
      produtos: [
        { codigo: 'p1', nome: 'Lasanha', descricao: 'Molho de carne.', preco: 42 },
        { codigo: 'p2', nome: 'Talharim', descricao: null, preco: 38.5 },
      ],
    },
    {
      codigo: 'c2',
      nome: 'Bebidas',
      ordemExibicao: 2,
      produtos: [{ codigo: 'p3', nome: 'Suco', descricao: null, preco: 9 }],
    },
  ],
};

describe('Cardápio público', () => {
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
    http.verify({ ignoreCancelled: true });
  });

  const url = () => TestBed.inject(Router).url;
  const estabilizar = () => harness.fixture.whenStable();
  const tela = () => harness.routeNativeElement!;
  const limpo = (e: Element) => e.textContent!.replace(/\s+/g, ' ').trim();
  const texto = () => limpo(tela());
  const titulo = () => limpo(tela().querySelector('h1')!);
  const cabecalho = () => [...tela().querySelectorAll('header a, header button')].map(limpo);
  const consulta = () => http.expectOne({ method: 'GET', url: URL_CARDAPIO });
  const lista = () => http.expectOne((r) => r.url === '/api/v1/restaurantes');
  const link = (nome: string) =>
    [...tela().querySelectorAll('a')].find((a) => limpo(a).includes(nome))!;

  async function abrir(jwt?: string, caminho = '/restaurantes/r1') {
    if (jwt) TestBed.inject(Sessao).iniciar({ token: jwt, expiresIn: 3600 });
    await harness.navigateByUrl(caminho);
    await estabilizar();
  }

  async function responder(corpo: object = CARDAPIO) {
    consulta().flush(corpo);
    await estabilizar();
  }

  async function clicar(nome: string) {
    [...document.querySelectorAll<HTMLElement>('button, a')]
      .find((e) => limpo(e).includes(nome))!
      .click();
    await estabilizar();
  }

  it('mostra o restaurante e o cardápio ao visitante, sem token', async () => {
    await abrir();
    const pedido = consulta();
    expect(pedido.request.headers.has('Authorization')).toBe(false);
    expect(texto()).toContain('Carregando cardápio…');
    pedido.flush(CARDAPIO);
    await estabilizar();

    expect(titulo()).toBe('Cantina do Carlos');
    expect(TestBed.inject(Title).getTitle()).toBe('Cantina do Carlos');
    expect(texto()).toContain('Fortaleza/CE · Taxa de entrega R$ 7,90');
    expect(texto()).toContain('Aberto');
    expect(texto()).not.toContain('está fechado agora');
    expect([...tela().querySelectorAll('section h2')].map(limpo)).toEqual(['Massas', 'Bebidas']);
    const produtos = [...tela().querySelectorAll('article')].map((a) => [...a.children].map(limpo));
    expect(produtos[0]).toEqual(['Lasanha', 'Molho de carne.', 'R$ 42,00']);
    expect(produtos[1]).toEqual(['Talharim', 'R$ 38,50']);
    expect(tela().querySelector('header a[aria-current]')!.textContent!.trim()).toBe(
      'Restaurantes',
    );
  });

  it('rola até a categoria do atalho sem mudar de rota', async () => {
    const original = HTMLElement.prototype.scrollIntoView;
    const rolar = vi.fn();
    HTMLElement.prototype.scrollIntoView = rolar;
    try {
      await abrir();
      await responder();
      expect([...tela().querySelectorAll('nav[aria-label=Categorias] button')].map(limpo)).toEqual([
        'Massas',
        'Bebidas',
      ]);
      await clicar('Bebidas');

      expect(limpo((rolar.mock.contexts[0] as HTMLElement).querySelector('h2')!)).toBe('Bebidas');
      expect(url()).toBe('/restaurantes/r1');
    } finally {
      HTMLElement.prototype.scrollIntoView = original;
    }
  });

  it('avisa que o restaurante está fechado', async () => {
    await abrir();
    await responder({ ...CARDAPIO, restaurante: { ...RESTAURANTE, aberto: false } });

    expect(texto()).toContain('Fechado agora');
    expect(tela().querySelectorAll('article')).toHaveLength(3);
    expect(texto()).toContain(
      'O restaurante está fechado agora. Você pode ver o cardápio, mas não consegue pedir.',
    );
  });

  it('avisa quando não há produtos', async () => {
    await abrir();
    await responder({ restaurante: RESTAURANTE, categorias: [] });

    expect(texto()).toContain('Este restaurante ainda não tem produtos disponíveis.');
    expect(tela().querySelector('nav[aria-label=Categorias]')).toBeNull();
  });

  it('distingue restaurante inexistente de falha', async () => {
    await abrir();
    consulta().flush({}, { status: 404, statusText: 'x' });
    await estabilizar();

    expect(texto()).toContain('Restaurante não encontrado.');
    expect(texto()).not.toContain('Não foi possível');
    expect(link('Ver restaurantes').getAttribute('href')).toBe('/');
  });

  it('mostra a falha e tenta de novo, com o foco no título', async () => {
    await abrir();
    consulta().flush({}, { status: 500, statusText: 'x' });
    await estabilizar();
    expect(limpo(tela().querySelector('[role=alert]')!)).toBe(
      'Não foi possível carregar o cardápio.',
    );

    await clicar('Tentar novamente');
    expect(document.activeElement).toBe(tela().querySelector('h1'));
    await responder();
    expect(titulo()).toBe('Cantina do Carlos');
  });

  it('é aberto pelo cartão da lista, e o "← Restaurantes" volta à mesma busca', async () => {
    await abrir(undefined, '/?nome=cant&pagina=2');
    lista().flush({ content: [RESTAURANTE], page: 1, size: 20, totalElements: 21 });
    await estabilizar();
    await clicar('Cantina do Carlos');
    expect(url()).toBe('/restaurantes/r1');
    await responder();

    await clicar('← Restaurantes');
    expect(url()).toBe('/?nome=cant&pagina=2');
    lista().flush({ content: [RESTAURANTE], page: 1, size: 20, totalElements: 21 });
  });

  it('por link direto, o "← Restaurantes" leva à lista toda', async () => {
    await abrir();
    await responder();

    expect(link('← Restaurantes').getAttribute('href')).toBe('/');
  });

  it('mostra ao cliente o menu com o nome, e o "Sair" fica no cardápio', async () => {
    await abrir(token('CLIENTE'));
    http.expectOne('/api/v1/clientes/me').flush({ nome: 'Ana Souza' });
    await responder();
    expect(cabecalho()).toEqual(['Restaurantes', 'Minha conta', 'AAna Souza']);

    await clicar('AAna Souza');
    await clicar('Sair');
    expect(url()).toBe('/restaurantes/r1');
    expect(cabecalho()).toEqual(['Restaurantes', 'Entrar']);
    expect(document.activeElement).toBe(tela().querySelector('h1'));
  });

  it('deixa o entregador ver', async () => {
    await abrir(token('ENTREGADOR'));
    await responder();

    expect(cabecalho()).toEqual(['Restaurantes', 'Sair']);
  });

  it.each([
    ['RESTAURANTE', '/meu-restaurante'],
    ['ADMIN', '/admin/restaurantes'],
  ])('leva o perfil %s para a própria área', async (grupo, area) => {
    await abrir(token(grupo));

    expect(url()).toBe(area);
    http.match(() => true);
  });

  it('não confunde o cadastro de restaurante com um cardápio', async () => {
    await abrir(undefined, '/restaurantes/cadastro');

    expect(titulo()).not.toBe('Cardápio');
    http.expectNone((r) => r.url.endsWith('/cardapio'));
  });
});

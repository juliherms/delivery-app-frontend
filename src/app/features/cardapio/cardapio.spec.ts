import { LiveAnnouncer } from '@angular/cdk/a11y';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { provideApi } from '../../core/api/provide-api';
import { Sessao } from '../../core/auth/sessao';

function token(grupo: string): string {
  const corpo = btoa(JSON.stringify({ email: 'carlos@exemplo.com', groups: [grupo] })).replace(
    /=+$/,
    '',
  );
  return `cabecalho.${corpo}.assinatura`;
}

const DONO = token('RESTAURANTE');
const CATEGORIAS_URL = '/api/v1/restaurantes/me/categorias';
const PRODUTOS_URL = '/api/v1/restaurantes/me/produtos';

const CATEGORIAS = [
  { codigo: 'c1', nome: 'Massas', ordemExibicao: 0 },
  { codigo: 'c2', nome: 'Bebidas', ordemExibicao: 1 },
  { codigo: 'c3', nome: 'Sobremesas', ordemExibicao: null },
];

function produto(codigo: string, categoriaCodigo: string, nome: string, disponivel = true) {
  return { codigo, categoriaCodigo, nome, descricao: null, preco: 42, disponivel };
}

const PRODUTOS = [
  produto('p1', 'c1', 'Lasanha'),
  produto('p2', 'c1', 'Nhoque', false),
  produto('p3', 'c1', 'Talharim'),
  produto('p4', 'c2', 'Suco'),
];

describe('Cardápio', () => {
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
    http.verify({ ignoreCancelled: true });
    vi.useRealTimers();
  });

  const url = () => TestBed.inject(Router).url;
  const estabilizar = () => harness.fixture.whenStable();
  const tela = () => harness.routeNativeElement!;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const limpo = (e: Element) => e.textContent!.replace(/\s+/g, ' ').trim();
  const categorias = () => [...tela().querySelectorAll<HTMLButtonElement>('button.escolher')];
  const linhas = () =>
    [...tela().querySelectorAll('tbody tr')].map((tr) => [...tr.children].map(limpo));
  const botao = (nome: string) =>
    [...tela().querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent!.includes(nome),
    )!;

  async function abrir(jwt = DONO) {
    TestBed.inject(Sessao).iniciar({ token: jwt, expiresIn: 3600 });
    await harness.navigateByUrl('/meu-restaurante/cardapio');
    await estabilizar();
  }

  const pedidoDeCategorias = () => http.expectOne({ method: 'GET', url: CATEGORIAS_URL });
  const pedidoDeProdutos = (pagina = 0) =>
    http.expectOne((r) => r.url === PRODUTOS_URL && r.params.get('page') === `${pagina}`);

  const pagina = (content: object[], page = 0, total = content.length) => ({
    content,
    page,
    size: 100,
    totalElements: total,
  });

  async function carregar(cats: object[] = CATEGORIAS, produtos: object[] = PRODUTOS) {
    pedidoDeCategorias().flush(cats);
    pedidoDeProdutos().flush(pagina(produtos));
    await estabilizar();
  }

  it('busca categorias e produtos com o token e anuncia o carregamento', async () => {
    const anunciar = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');
    await abrir();

    const cats = pedidoDeCategorias();
    const prods = pedidoDeProdutos();
    expect(cats.request.headers.get('Authorization')).toBe(`Bearer ${DONO}`);
    expect(prods.request.headers.get('Authorization')).toBe(`Bearer ${DONO}`);
    expect(prods.request.params.get('size')).toBe('100');
    expect(texto()).toContain('Carregando seu cardápio…');
    expect(anunciar).toHaveBeenCalledWith('Carregando seu cardápio…', 1000);
    cats.flush([]);
    prods.flush(pagina([]));
  });

  it('lista as categorias na ordem recebida, com "—" sem ordem e a contagem', async () => {
    await abrir();
    await carregar();

    expect(categorias().map(limpo)).toEqual(['0 Massas (3)', '1 Bebidas (1)', '— Sobremesas (0)']);
  });

  it('seleciona a primeira categoria e lista seus produtos', async () => {
    await abrir();
    await carregar();

    expect(categorias()[0].getAttribute('aria-current')).toBe('true');
    expect(categorias()[1].getAttribute('aria-current')).toBeNull();
    expect(tela().querySelector('.produtos h2')!.textContent!.trim()).toBe('Massas');
    expect(linhas()).toEqual([
      ['Lasanha', 'R$ 42,00', 'Sim'],
      ['Nhoque', 'R$ 42,00', 'Não · oculto'],
      ['Talharim', 'R$ 42,00', 'Sim'],
    ]);
  });

  it('troca de categoria sem buscar de novo', async () => {
    await abrir();
    await carregar();

    categorias()[1].click();
    await estabilizar();

    expect(categorias()[1].getAttribute('aria-current')).toBe('true');
    expect(tela().querySelector('.produtos h2')!.textContent!.trim()).toBe('Bebidas');
    expect(linhas()).toEqual([['Suco', 'R$ 42,00', 'Sim']]);
  });

  it('avisa quando a categoria não tem produtos', async () => {
    await abrir();
    await carregar();

    categorias()[2].click();
    await estabilizar();

    expect(texto()).toContain('Nenhum produto nesta categoria.');
    expect(tela().querySelector('table')).toBeNull();
  });

  it('avisa quando não há categorias', async () => {
    await abrir();
    await carregar([], []);

    expect(texto()).toContain('Nenhuma categoria ainda.');
    expect(tela().querySelector('.produtos')).toBeNull();
  });

  it('busca todas as páginas de produtos', async () => {
    const cem = Array.from({ length: 100 }, (_, i) => produto(`p${i}`, 'c1', `Prato ${i}`));
    await abrir();
    pedidoDeCategorias().flush(CATEGORIAS);
    pedidoDeProdutos(0).flush(pagina(cem, 0, 101));
    pedidoDeProdutos(1).flush(pagina([produto('u', 'c2', 'Suco')], 1, 101));
    await estabilizar();

    expect(categorias().map(limpo)).toEqual([
      '0 Massas (100)',
      '1 Bebidas (1)',
      '— Sobremesas (0)',
    ]);
  });

  it('não mostra contagens incompletas se uma página falhar, e deixa tentar de novo', async () => {
    await abrir();
    pedidoDeCategorias().flush(CATEGORIAS);
    pedidoDeProdutos(0).flush(pagina([produto('p1', 'c1', 'Lasanha')], 0, 101));
    pedidoDeProdutos(1).flush({}, { status: 500, statusText: 'x' });
    await estabilizar();

    expect(tela().querySelector('[role=alert]')!.textContent).toContain(
      'Não foi possível carregar seu cardápio.',
    );
    expect(categorias()).toEqual([]);

    const titulo = tela().querySelector('h1')!;
    botao('Tentar novamente').click();
    await estabilizar();
    expect(document.activeElement).toBe(titulo);

    await carregar();
    expect(tela().querySelector('h1')).toBe(titulo);
    expect(categorias().length).toBe(3);
  });

  it('com 401 encerra a sessão sem mostrar falha de carregamento', async () => {
    await abrir();
    const prods = pedidoDeProdutos();
    pedidoDeCategorias().flush({}, { status: 401, statusText: 'x' });
    await estabilizar();

    expect(prods.cancelled).toBe(true);
    expect(url()).toBe('/entrar');
    expect(TestBed.inject(Sessao).atual()).toBeNull();
  });

  it('marca "Cardápio" no menu e leva a "Meu restaurante"', async () => {
    await abrir();
    await carregar();

    const links = [...tela().querySelectorAll<HTMLAnchorElement>('nav a')];
    expect(links.map(limpo)).toEqual(['Meu restaurante', 'Cardápio']);
    expect(links.map((a) => a.getAttribute('aria-current'))).toEqual([null, 'page']);
    expect(links[0].getAttribute('href')).toBe('/meu-restaurante');
  });

  it('sai pelo menu', async () => {
    await abrir();
    await carregar();

    botao('Sair').click();
    await estabilizar();

    expect(url()).toBe('/entrar');
    expect(TestBed.inject(Sessao).atual()).toBeNull();
  });

  it('quando a sessão vence com a tela aberta, volta ao login', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await abrir();
    await carregar();
    await vi.advanceTimersByTimeAsync(3_601_000);
    await estabilizar();

    expect(url()).toBe('/entrar');
    expect(texto()).toContain('Sua sessão expirou.');
  });

  it('manda o visitante para o login', async () => {
    await harness.navigateByUrl('/meu-restaurante/cardapio');
    await estabilizar();

    expect(url()).toBe('/entrar');
  });

  it('manda o cliente para a área dele', async () => {
    await abrir(token('CLIENTE'));

    expect(url()).toBe('/minha-conta');
    http.expectNone(CATEGORIAS_URL);
    http.expectNone((r) => r.url === PRODUTOS_URL);
    // Os pedidos da tela do cliente não interessam aqui.
    http.match(() => true);
  });
});

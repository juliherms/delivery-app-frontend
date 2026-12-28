import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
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
    expect(texto()).toContain('21 restaurantes encontrados');
    expect(cartoes().map((c) => limpo(c.querySelector('h2')!))).toEqual([
      'Bella Pizza',
      'Cantina do Carlos',
    ]);
    expect(limpo(cartoes()[0])).toContain('Fortaleza/CE · Entrega R$ 7,90');
    expect(limpo(cartoes()[0])).toContain('Aberto');
    expect(limpo(cartoes()[1])).toContain('Fechado agora');
    expect(cartoes()[1].classList).toContain('fechado');
    expect(tela().querySelector('li a, li button')).toBeNull();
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

    expect(cabecalho()).toEqual(['Restaurantes', 'Entrar']);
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

    expect(cabecalho()).toEqual(['Restaurantes', 'Minha conta', 'AAna Souza']);
    await clicar('AAna Souza');
    await clicar('Sair');

    expect(url()).toBe('/');
    expect(sessionStorage.length).toBe(0);
    expect(cabecalho()).toEqual(['Restaurantes', 'Entrar']);
    expect(cartoes().length).toBe(2);
  });

  it('mantém o menu do cliente se o nome não vier', async () => {
    await abrir(CLIENTE);
    nomeDoCliente().flush({}, { status: 500, statusText: 'x' });
    await responder();

    expect(cabecalho()).toEqual(['Restaurantes', 'Minha conta', 'CCliente']);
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
    expect(cabecalho()).toEqual(['Restaurantes', 'Entrar']);
  });

  it('trata a sessão vencida como visitante', async () => {
    TestBed.inject(Sessao).iniciar({ token: CLIENTE, expiresIn: -1 });
    await abrir();
    await responder();

    expect(url()).toBe('/');
    expect(cabecalho()).toEqual(['Restaurantes', 'Entrar']);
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
});

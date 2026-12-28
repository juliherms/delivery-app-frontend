import { LiveAnnouncer } from '@angular/cdk/a11y';
import { OverlayContainer } from '@angular/cdk/overlay';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { autenticacao } from '../../core/auth/autenticacao';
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
  nome: 'Cantina',
  cidade: 'Fortaleza',
  uf: 'CE',
  taxaEntrega: 7.9,
  aberto: true,
};
const cardapio = (restaurante = RESTAURANTE) => ({
  restaurante,
  categorias: [
    {
      codigo: 'c1',
      nome: 'Massas',
      ordemExibicao: 1,
      produtos: [{ codigo: 'p1', nome: 'Lasanha', descricao: null, preco: 42 }],
    },
  ],
});
const item = (codigo: string, nome: string) => ({
  codigo,
  nome,
  preco: 42,
  quantidade: 2,
  observacao: 'Sem cebola',
});

// O primeiro teste carrega várias telas sob demanda e passa perto dos 5 s padrão.
describe('Ir para pagamento', { timeout: 15_000 }, () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([autenticacao])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    localStorage.clear();
    TestBed.inject(OverlayContainer).ngOnDestroy();
    http.verify({ ignoreCancelled: true });
    vi.useRealTimers();
  });

  const url = () => TestBed.inject(Router).url;
  const estabilizar = () => harness.fixture.whenStable();
  const tela = () => harness.routeNativeElement!;
  const limpo = (e: Element) => e.textContent!.replace(/\s+/g, ' ').trim();
  const texto = () => limpo(tela());

  function semear(itens = [item('p1', 'Lasanha')]) {
    localStorage.setItem(
      'fominha.sacola',
      JSON.stringify({ restaurante: { codigo: 'r1', nome: 'Cantina', taxaEntrega: 5 }, itens }),
    );
  }

  const logar = (grupo: string, expiresIn = 3600) =>
    TestBed.inject(Sessao).iniciar({ token: token(grupo), expiresIn });

  async function ir(caminho: string) {
    await harness.navigateByUrl(caminho);
    await estabilizar();
  }

  async function consultar(corpo: object = cardapio()) {
    http.expectOne(URL_CARDAPIO).flush(corpo);
    await estabilizar();
  }

  /** O cabeçalho do cliente pede o nome. */
  const nome = () => http.match('/api/v1/clientes/me').forEach((r) => r.flush({ nome: 'Ana' }));

  async function clicar(rotulo: string) {
    [...document.querySelectorAll<HTMLElement>('button, a')]
      .find((e) => limpo(e) === rotulo)!
      .click();
    await estabilizar();
  }

  function digitar(campo: string, valor: string) {
    const entrada = tela().querySelector<HTMLInputElement>(`[formcontrolname=${campo}]`)!;
    entrada.value = valor;
    entrada.dispatchEvent(new Event('input'));
  }

  async function preencherLogin() {
    digitar('email', 'ana@exemplo.com');
    digitar('senha', 'minhasenha');
    await clicar('Entrar');
    return http.expectOne('/api/v1/auth/login');
  }

  async function entrarComoCliente() {
    (await preencherLogin()).flush({ desafio: 'd1' });
    await estabilizar();
    digitar('codigo', '123456');
    await clicar('Confirmar');
    http
      .expectOne('/api/v1/auth/mfa/verificar')
      .flush({ token: token('CLIENTE'), expiresIn: 3600 });
    // A tela de destino é carregada sob demanda: espera a navegação terminar.
    await vi.waitFor(() => expect(url()).not.toBe('/entrar'));
    await estabilizar();
  }

  /** Visitante no cardápio, com a sacola montada, vai para o pagamento. */
  async function pedirPagamento() {
    semear();
    await ir('/restaurantes/r1');
    await consultar();
    await clicar('Ir para pagamento');
  }

  it('o visitante entra com senha e código e cai no pagamento, com os mesmos itens', async () => {
    await pedirPagamento();
    expect(url()).toBe('/entrar');

    await entrarComoCliente();
    expect(url()).toBe('/pagamento');
    nome();
    await consultar();
    expect(texto()).toContain('2× Lasanha');
  });

  it('o destino sobrevive ao cadastro feito no meio do caminho', async () => {
    await pedirPagamento();
    await ir('/clientes/cadastro');
    await ir('/entrar');
    await entrarComoCliente();

    expect(url()).toBe('/pagamento');
    nome();
    await consultar();
  });

  it('o destino é esquecido ao abrir a lista', async () => {
    await pedirPagamento();
    await ir('/');
    http.expectOne((r) => r.url === '/api/v1/restaurantes');
    await ir('/entrar');
    await entrarComoCliente();

    expect(url()).toBe('/');
    nome();
    http.expectOne((r) => r.url === '/api/v1/restaurantes');
  });

  it('mostra ao cliente o resumo, sem criar pedido', async () => {
    semear();
    logar('CLIENTE');
    await ir('/pagamento');
    nome();
    expect(texto()).toContain('Carregando…');
    await consultar();

    expect(limpo(tela().querySelector('h1')!)).toBe('Pagamento');
    expect(limpo(tela().querySelector('h2')!)).toBe('Cantina');
    expect(texto()).toContain('2× Lasanha');
    expect(texto()).toContain('Observação: Sem cebola');
    expect([...tela().querySelectorAll('dd')].map(limpo)).toEqual([
      'R$ 84,00',
      'R$ 7,90',
      'R$ 91,90',
    ]);
    expect(texto()).toContain('O pagamento ainda não está disponível.');
    const voltar = [...tela().querySelectorAll('a')].find(
      (a) => limpo(a) === '← Voltar ao cardápio',
    )!;
    expect(voltar.getAttribute('href')).toBe('/restaurantes/r1');
    http.expectNone((r) => r.url.includes('pedidos'));
  });

  it('retira o que não está mais disponível e avisa do restaurante fechado', async () => {
    semear([item('p1', 'Lasanha'), item('fora', 'Nhoque')]);
    logar('CLIENTE');
    await ir('/pagamento');
    nome();
    await consultar(cardapio({ ...RESTAURANTE, aberto: false }));

    expect(texto()).toContain('Nhoque não está mais disponível e saiu da sacola.');
    expect(texto()).not.toContain('× Nhoque');
    expect(texto()).toContain('O restaurante está fechado agora. Não é possível pedir.');
  });

  it('fica na tela, com o aviso, quando nada sobra', async () => {
    semear([item('fora', 'Nhoque')]);
    logar('CLIENTE');
    await ir('/pagamento');
    nome();
    await consultar();

    expect(url()).toBe('/pagamento');
    expect(texto()).toContain('Nhoque não está mais disponível');
    expect(texto()).toContain('Sua sacola está vazia.');
  });

  it('mostra a falha, mantém a sacola e tenta de novo', async () => {
    semear();
    logar('CLIENTE');
    await ir('/pagamento');
    nome();
    http.expectOne(URL_CARDAPIO).flush({}, { status: 500, statusText: 'x' });
    await estabilizar();

    expect(texto()).toContain('Não foi possível carregar o cardápio.');
    expect(localStorage.getItem('fominha.sacola')).not.toBeNull();
    await clicar('Tentar novamente');
    await consultar();
    expect(texto()).toContain('× Lasanha');
  });

  it('descarta a sacola do restaurante que deixou de existir', async () => {
    semear();
    logar('CLIENTE');
    await ir('/pagamento');
    nome();
    http.expectOne(URL_CARDAPIO).flush({}, { status: 404, statusText: 'x' });
    await estabilizar();

    expect(url()).toBe('/pagamento');
    expect(texto()).toContain('A sacola que era deste restaurante foi descartada.');
  });

  it('pede ao entregador uma conta de cliente, e o "Sair" apaga a sacola', async () => {
    semear();
    logar('ENTREGADOR');
    await ir('/pagamento');

    expect(texto()).toContain('Para pedir, entre com uma conta de cliente.');
    tela().querySelector<HTMLButtonElement>('main button')!.click();
    await estabilizar();
    expect(url()).toBe('/');
    expect(localStorage.getItem('fominha.sacola')).toBeNull();
    http.expectOne((r) => r.url === '/api/v1/restaurantes');
  });

  it.each([
    ['RESTAURANTE', '/meu-restaurante'],
    ['ADMIN', '/admin/restaurantes'],
  ])('leva o perfil %s para a própria área', async (grupo, area) => {
    semear();
    logar(grupo);
    await ir('/pagamento');

    expect(url()).toBe(area);
    http.match(() => true);
  });

  it.each([undefined, 'CLIENTE'])('com a sacola vazia (%s), vai para a lista', async (grupo) => {
    if (grupo) logar(grupo);
    await ir('/pagamento');

    expect(url()).toBe('/');
    nome();
    http.expectOne((r) => r.url === '/api/v1/restaurantes');
  });

  it('com a sessão vencida na tela, vai para o login, mantém a sacola e volta depois', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    semear();
    logar('CLIENTE', 60);
    await harness.navigateByUrl('/pagamento');
    nome();
    http.expectOne(URL_CARDAPIO).flush(cardapio());
    await vi.advanceTimersByTimeAsync(61_000);

    expect(url()).toBe('/entrar');
    expect(localStorage.getItem('fominha.sacola')).not.toBeNull();
    vi.useRealTimers();
    await estabilizar();
    await entrarComoCliente();
    expect(url()).toBe('/pagamento');
    nome();
    await consultar();
  });

  it('o destino de quem saiu do pagamento por conta própria não fica', async () => {
    semear();
    logar('CLIENTE');
    await ir('/pagamento');
    nome();
    await consultar();
    await ir('/minha-conta');
    http.match(() => true).forEach((r) => r.flush({}, { status: 500, statusText: 'x' }));
    TestBed.inject(Sessao).expirar();
    await ir('/entrar');
    await entrarComoCliente();

    expect(url()).toBe('/');
    nome();
    http.expectOne((r) => r.url === '/api/v1/restaurantes');
  });

  it('volta ao pagamento se a sessão acabar depois de ter chegado a ele pelo login', async () => {
    await pedirPagamento();
    await entrarComoCliente();
    nome();
    await consultar();

    // O mesmo que um 401: a sessão acaba e a tela vai para o login.
    TestBed.inject(Sessao).expirar();
    await ir('/entrar');
    await entrarComoCliente();

    expect(url()).toBe('/pagamento');
    nome();
    await consultar();
  });

  it('vai para a lista se outra aba esvaziar a sacola, mesmo depois de um aviso', async () => {
    semear([item('p1', 'Lasanha'), item('fora', 'Nhoque')]);
    logar('CLIENTE');
    await ir('/pagamento');
    nome();
    await consultar();
    expect(texto()).toContain('Nhoque não está mais disponível');

    localStorage.removeItem('fominha.sacola');
    window.dispatchEvent(new StorageEvent('storage', { key: 'fominha.sacola' }));
    await vi.waitFor(() => expect(url()).toBe('/'));
    await estabilizar();
    nome();
    http.expectOne((r) => r.url === '/api/v1/restaurantes');
  });

  const falado = () =>
    vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce').mockResolvedValue(undefined);

  it.each([
    [
      200,
      false,
      [item('p1', 'Lasanha')],
      'O restaurante está fechado agora. Não é possível pedir.',
    ],
    [200, false, [item('fora', 'Nhoque')], 'Nhoque não está mais disponível e saiu da sacola.'],
    [200, true, [item('p1', 'Lasanha')], ''],
    [500, true, [item('p1', 'Lasanha')], ''],
    [404, true, [item('p1', 'Lasanha')], 'A sacola que era deste restaurante foi descartada.'],
  ])(
    'anuncia o carregamento e o resultado (%s, aberto %s)',
    async (status, aberto, itens, frase) => {
      const espiao = falado();
      semear(itens);
      logar('CLIENTE');
      await ir('/pagamento');
      nome();
      http
        .expectOne(URL_CARDAPIO)
        .flush(cardapio({ ...RESTAURANTE, aberto }), { status, statusText: 'x' });
      await estabilizar();

      expect(espiao.mock.calls.map(([t]) => t)).toEqual(['Carregando…', frase]);
    },
  );
});

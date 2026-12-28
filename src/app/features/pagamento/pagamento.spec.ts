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
const ENDERECO = {
  logradouro: 'Rua Silva Paulet',
  numero: '1200',
  complemento: 'Apto 302',
  bairro: 'Aldeota',
  cidade: 'Fortaleza',
  uf: 'CE',
  cep: '60120020',
};
const PEDIDO = {
  codigo: 'ped-1',
  restaurante: { codigo: 'r1', nome: 'Cantina' },
  status: 'CONFIRMADO',
  formaPagamento: 'DINHEIRO',
  itens: [{ nomeProduto: 'Lasanha', precoUnitario: 45, quantidade: 2, subtotal: 90 }],
  enderecoEntrega: ENDERECO,
  subtotal: 90,
  taxaEntrega: 7.9,
  total: 97.9,
  pagamento: { forma: 'DINHEIRO', status: 'PENDENTE', valor: 97.9, trocoPara: 100 },
};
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
  const nome = () =>
    http
      .match('/api/v1/clientes/me')
      .filter((r) => !r.cancelled)
      .forEach((r) => r.flush({ nome: 'Ana', enderecos: [ENDERECO] }));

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

  it('mostra ao cliente o endereço, as formas e o resumo, sem criar pedido sozinho', async () => {
    semear();
    logar('CLIENTE');
    await ir('/pagamento');
    nome();
    expect(texto()).toContain('Carregando…');
    await consultar();

    expect(limpo(tela().querySelector('h1')!)).toBe('Finalizar pedido');
    expect(texto()).toContain('Rua Silva Paulet, 1200, Apto 302 · Aldeota · Fortaleza/CE');
    const formas = [...tela().querySelectorAll<HTMLInputElement>('input[name=forma]')];
    expect(formas.map((f) => [f.checked, f.disabled])).toEqual([
      [true, false],
      [false, false],
      [false, false],
    ]);
    expect(limpo(tela().querySelector('h2')!)).toBe('Cantina');
    expect(texto()).toContain('2× Lasanha');
    expect(texto()).toContain('Obs.: Sem cebola');
    expect([...tela().querySelectorAll('dd')].map(limpo)).toEqual([
      'R$ 84,00',
      'R$ 7,90',
      'R$ 91,90',
    ]);
    const voltar = [...tela().querySelectorAll('a')].find(
      (a) => limpo(a) === '← Voltar ao cardápio',
    )!;
    expect(voltar.getAttribute('href')).toBe('/restaurantes/r1');
    http.expectNone((r) => r.url.includes('pedidos'));
  });

  it('ao chegar pelo app, o foco vai para o título; na página recém-aberta, não', async () => {
    semear();
    logar('CLIENTE');
    const titulo = () => tela().querySelector('h1');
    await ir('/pagamento');
    nome();
    await consultar();
    expect(document.activeElement).not.toBe(titulo());

    await ir('/pedidos/ped-1');
    nome();
    http.expectOne('/api/v1/pedidos/ped-1').flush(PEDIDO);
    await estabilizar();
    expect(document.activeElement).toBe(titulo());

    await ir('/pagamento');
    nome();
    await consultar();
    expect(document.activeElement).toBe(titulo());
  });

  it('anuncia o envio, a conferência e o pedido não encontrado, e o foco volta ao título', async () => {
    const anunciar = vi
      .spyOn(TestBed.inject(LiveAnnouncer), 'announce')
      .mockResolvedValue(undefined);
    const lista = () => http.expectOne((r) => r.method === 'GET' && r.url === '/api/v1/pedidos');
    semear();
    logar('CLIENTE');
    await ir('/pagamento');
    nome();
    http.expectOne(URL_CARDAPIO).flush({}, { status: 500, statusText: 'x' });
    await estabilizar();
    await clicar('Tentar novamente');
    expect(document.activeElement).toBe(tela().querySelector('h1'));
    await consultar();

    tela().querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    await estabilizar();
    tela().querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await estabilizar();
    expect(anunciar).toHaveBeenLastCalledWith('Enviando o pedido…');
    http.expectOne('/api/v1/pedidos').error(new ProgressEvent('error'));
    await estabilizar();
    lista().error(new ProgressEvent('error'));
    await estabilizar();
    await clicar('Conferir de novo');
    expect(anunciar).toHaveBeenLastCalledWith('Conferindo se o pedido foi registrado…');
    lista().error(new ProgressEvent('error'));
    await estabilizar();

    await ir('/pedidos/outro');
    nome();
    http.expectOne('/api/v1/pedidos/outro').flush({}, { status: 500, statusText: 'x' });
    await estabilizar();
    (document.activeElement as HTMLElement).blur();
    await clicar('Tentar novamente');
    expect(document.activeElement).toBe(tela().querySelector('h1'));
    http.expectOne('/api/v1/pedidos/outro').flush({}, { status: 404, statusText: 'x' });
    await estabilizar();
    expect(anunciar).toHaveBeenLastCalledWith('Pedido não encontrado.');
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

  describe('confirmar o pedido', () => {
    // 2 × R$ 42,00 + R$ 7,90 = R$ 91,90.
    async function abrir() {
      semear();
      logar('CLIENTE');
      await ir('/pagamento');
      nome();
      await consultar();
    }
    const confirmar = () => clicar('Confirmar pedido · R$ 91,90');
    const posts = () => http.match((r) => r.method === 'POST' && r.url === '/api/v1/pedidos');
    async function troco(valor: string) {
      digitar('troco', valor);
      await estabilizar();
    }
    async function semTroco() {
      tela().querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
      await estabilizar();
    }
    async function criado() {
      const [post] = posts();
      post.flush(PEDIDO, { status: 201, statusText: 'x' });
      await vi.waitFor(() => expect(url()).toBe('/pedidos/ped-1'));
      await estabilizar();
      return post.request;
    }
    async function consultarPedido() {
      nome();
      const pedido = http.expectOne('/api/v1/pedidos/ped-1');
      pedido.flush(PEDIDO);
      await estabilizar();
      return pedido.request;
    }

    it.each([
      ['', 'Informe o valor ou marque "Não preciso de troco".'],
      ['abc', 'Informe um valor como 100,00.'],
      ['50,00', 'Precisa ser igual ou maior que o total (R$ 91,90).'],
    ])('com o troco "%s", mostra o erro e não envia', async (valor, erro) => {
      await abrir();
      await troco(valor);
      await confirmar();

      expect(texto()).toContain(erro);
      expect(posts()).toHaveLength(0);
      expect(document.activeElement).toBe(tela().querySelector('[formcontrolname=troco]'));
    });

    it('envia o pedido com o token, uma vez só, e mostra a confirmação', async () => {
      await abrir();
      await troco('91,90');
      await confirmar();
      await confirmar();
      const enviados = posts();
      expect(enviados).toHaveLength(1);
      expect(enviados[0].request.headers.get('Authorization')).toBe(`Bearer ${token('CLIENTE')}`);
      expect(enviados[0].request.body).toEqual({
        restauranteCodigo: 'r1',
        formaPagamento: 'DINHEIRO',
        itens: [{ produtoCodigo: 'p1', quantidade: 2, observacao: 'Sem cebola' }],
        trocoPara: 91.9,
      });

      enviados[0].flush(PEDIDO, { status: 201, statusText: 'x' });
      await vi.waitFor(() => expect(url()).toBe('/pedidos/ped-1'));
      await estabilizar();
      const consulta = await consultarPedido();

      expect(consulta.headers.get('Authorization')).toContain('Bearer ');
      expect(localStorage.getItem('fominha.sacola')).toBeNull();
      // Os valores são os do pedido criado, não os que a sacola mostrava.
      expect([...tela().querySelectorAll('dd')].map(limpo)).toEqual([
        'R$ 90,00',
        'R$ 7,90',
        'R$ 97,90',
      ]);
      expect(texto()).toContain('#PED-1');
      expect(texto()).toContain('Confirmado');
      expect(texto()).toContain('2× Lasanha');
      expect(texto()).toContain('Rua Silva Paulet, 1200, Apto 302');
      expect(texto()).toContain('Dinheiro na entrega · troco para R$ 100,00');
    });

    it('com PIX, não pede troco nem manda `trocoPara`', async () => {
      await abrir();
      tela().querySelectorAll<HTMLInputElement>('input[type=radio][value=PIX]')[0].click();
      await estabilizar();
      expect(tela().querySelector('[formcontrolname=troco]')).toBeNull();
      await confirmar();
      const pedido = await criado();

      expect(pedido.body.formaPagamento).toBe('PIX');
      expect(pedido.body).not.toHaveProperty('trocoPara');
      expect(localStorage.getItem('fominha.sacola')).toBeNull();
      await consultarPedido();
    });

    it('de volta do PIX para dinheiro, o troco volta a ser exigido', async () => {
      await abrir();
      const forma = (valor: string) =>
        tela().querySelector<HTMLInputElement>(`input[value=${valor}]`)!.click();
      forma('PIX');
      await estabilizar();
      forma('DINHEIRO');
      await estabilizar();
      await confirmar();

      expect(texto()).toContain('Informe o valor ou marque "Não preciso de troco".');
      expect(posts()).toHaveLength(0);
    });

    it('sem troco, não manda `trocoPara`', async () => {
      await abrir();
      await semTroco();
      expect(tela().querySelector<HTMLInputElement>('[formcontrolname=troco]')!.disabled).toBe(
        true,
      );
      await confirmar();
      const pedido = await criado();

      expect(pedido.body).not.toHaveProperty('trocoPara');
      await consultarPedido();
    });

    it('esvazia a sacola mesmo que a pessoa saia da tela antes da resposta', async () => {
      await abrir();
      await semTroco();
      await confirmar();
      await ir('/restaurantes/r1');
      http.expectOne(URL_CARDAPIO).flush(cardapio());
      posts()[0].flush(PEDIDO, { status: 201, statusText: 'x' });
      await estabilizar();

      expect(url()).toBe('/restaurantes/r1');
      expect(localStorage.getItem('fominha.sacola')).toBeNull();
      nome();
    });

    it('quem sai e volta durante o envio não envia de novo, e vê a confirmação', async () => {
      await abrir();
      await semTroco();
      await confirmar();
      await ir('/restaurantes/r1');
      http.expectOne(URL_CARDAPIO).flush(cardapio());
      await ir('/pagamento');
      nome();
      await consultar();
      await semTroco();
      await confirmar();
      const enviados = posts();
      expect(enviados).toHaveLength(1);

      enviados[0].flush(PEDIDO, { status: 201, statusText: 'x' });
      await vi.waitFor(() => expect(url()).toBe('/pedidos/ped-1'));
      await estabilizar();
      await consultarPedido();
    });

    it('com a sessão vencida durante o envio, o login leva ao pedido criado', async () => {
      await abrir();
      await semTroco();
      await confirmar();
      const [post] = posts();
      TestBed.inject(Sessao).expirar();
      await ir('/entrar');
      post.flush(PEDIDO, { status: 201, statusText: 'x' });
      await entrarComoCliente();

      expect(url()).toBe('/pedidos/ped-1');
      await consultarPedido();
    });

    it('se a sessão venceu sem a tela saber, o login também leva ao pedido criado', async () => {
      await abrir();
      await semTroco();
      await confirmar();
      const [post] = posts();
      // O temporizador atrasado de uma aba em segundo plano: só o relógio andou.
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(Date.now() + 2 * 3600_000);
      post.flush(PEDIDO, { status: 201, statusText: 'x' });
      await vi.waitFor(() => expect(url()).toBe('/entrar'));
      vi.useRealTimers();
      await estabilizar();
      await entrarComoCliente();

      expect(url()).toBe('/pedidos/ped-1');
      await consultarPedido();
    });

    it('o aviso de falha some quando se tenta de novo, mesmo com o troco inválido', async () => {
      await abrir();
      await semTroco();
      await confirmar();
      posts()[0].flush({}, { status: 403, statusText: 'x' });
      await estabilizar();
      await semTroco();
      await confirmar();

      expect(tela().querySelector('[role=alert]')).toBeNull();
    });

    it('não envia com o restaurante fechado', async () => {
      semear();
      logar('CLIENTE');
      await ir('/pagamento');
      nome();
      await consultar(cardapio({ ...RESTAURANTE, aberto: false }));
      await semTroco();
      await confirmar();

      expect(posts()).toHaveLength(0);
    });

    it('sem o endereço do cadastro, não deixa confirmar, e tenta de novo', async () => {
      semear();
      logar('CLIENTE');
      await ir('/pagamento');
      http
        .match('/api/v1/clientes/me')
        .filter((r) => !r.cancelled)
        .forEach((r) => r.flush({}, { status: 500, statusText: 'x' }));
      await consultar();
      await semTroco();
      expect(texto()).toContain('Não foi possível carregar seu endereço.');
      await confirmar();
      expect(posts()).toHaveLength(0);

      await clicar('Tentar novamente');
      nome();
      await estabilizar();
      expect(texto()).toContain('Rua Silva Paulet');
    });
  });

  describe('quando o envio falha', () => {
    const NADA = 'Nada foi cobrado nem registrado.';
    const posts = () => http.match((r) => r.method === 'POST' && r.url === '/api/v1/pedidos');
    const alerta = () => {
      const e = tela().querySelector('[role=alert]');
      return e ? limpo(e) : '';
    };
    const botao = () => tela().querySelector<HTMLButtonElement>('button[type=submit]')!;
    const guardada = () => JSON.parse(localStorage.getItem('fominha.sacola')!);

    async function enviar(itens = [item('p1', 'Lasanha')], troco?: string) {
      semear(itens);
      logar('CLIENTE');
      await ir('/pagamento');
      nome();
      await consultar(cardapioCom(itens.map((i) => i.codigo)));
      if (troco === undefined) {
        tela().querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
      } else digitar('troco', troco);
      await estabilizar();
      botao().click();
      await estabilizar();
      return posts()[0];
    }

    /** O cardápio com estes produtos, cada um a R$ 42,00. */
    function cardapioCom(codigos: string[], restaurante = RESTAURANTE, preco = 42) {
      const corpo = cardapio(restaurante);
      corpo.categorias[0].produtos = codigos.map((codigo) => ({
        codigo,
        nome: codigo === 'p1' ? 'Lasanha' : 'Nhoque',
        descricao: null,
        preco,
      }));
      return corpo;
    }

    async function recusar(post: ReturnType<typeof posts>[number], status: number, corpo: object) {
      post.flush(corpo, { status, statusText: 'x' });
      await estabilizar();
    }

    async function semResposta(post: ReturnType<typeof posts>[number]) {
      post.error(new ProgressEvent('error'));
      await estabilizar();
    }

    async function conferencia(content: object[] | null) {
      const pedido = http.expectOne((r) => r.method === 'GET' && r.url === '/api/v1/pedidos');
      if (content) pedido.flush({ content, page: 0, size: 20, totalElements: content.length });
      else pedido.error(new ProgressEvent('error'));
      await estabilizar();
      return pedido.request;
    }

    const resumo = (mudancas: object = {}) => ({
      codigo: 'ped-1',
      restaurante: { codigo: 'r1', nome: 'Cantina' },
      formaPagamento: 'DINHEIRO',
      status: 'CONFIRMADO',
      total: 91.9,
      criadoEm: new Date().toISOString(),
      ...mudancas,
    });

    async function chegouNaConfirmacao() {
      await vi.waitFor(() => expect(url()).toBe('/pedidos/ped-1'));
      await estabilizar();
      nome();
      http.expectOne('/api/v1/pedidos/ped-1').flush(PEDIDO);
      expect(localStorage.getItem('fominha.sacola')).toBeNull();
    }

    it('retira o produto indisponível, diz o nome e espera nova confirmação', async () => {
      const post = await enviar([item('p1', 'Lasanha'), item('fora', 'Nhoque')]);
      await recusar(post, 422, { detail: 'O produto 1234 está indisponível.' });
      await consultar(cardapioCom(['p1']));

      expect(alerta()).toBe(
        `Não foi possível enviar o pedido. Nhoque não está mais disponível e saiu da sacola. ${NADA}`,
      );
      expect(texto()).not.toContain('1234');
      expect(guardada().itens).toHaveLength(1);
      expect(limpo(botao())).toBe('Confirmar pedido · R$ 91,90');
      expect(posts()).toHaveLength(0);
    });

    it('sem sobrar produto, mostra a sacola vazia', async () => {
      const post = await enviar([item('fora', 'Nhoque')]);
      await recusar(post, 404, { detail: 'Produto não encontrado: 1234.' });
      await consultar(cardapioCom(['p1']));

      expect(url()).toBe('/pagamento');
      expect(texto()).toContain('Sua sacola está vazia.');
      expect(alerta()).toContain('Nhoque não está mais disponível');
    });

    it('avisa que o restaurante fechou e mantém a sacola', async () => {
      const post = await enviar();
      await recusar(post, 422, { detail: 'O restaurante está fechado.' });
      await consultar(cardapioCom(['p1'], { ...RESTAURANTE, aberto: false }));

      expect(alerta()).toBe(
        `Não foi possível enviar o pedido. O restaurante está fechado. ${NADA}`,
      );
      expect(guardada().itens).toHaveLength(1);
    });

    it('descarta a sacola do restaurante que deixou de existir', async () => {
      const post = await enviar();
      await recusar(post, 404, { detail: 'Restaurante não encontrado.' });
      http.expectOne(URL_CARDAPIO).flush({}, { status: 404, statusText: 'x' });
      await estabilizar();

      expect(texto()).toContain('A sacola que era deste restaurante foi descartada.');
      expect(alerta()).toContain('Restaurante não encontrado.');
      expect(url()).toBe('/pagamento');
    });

    it('com o troco menor que o total novo, mostra o erro no campo', async () => {
      const post = await enviar([item('p1', 'Lasanha')], '95,00');
      await recusar(post, 422, {
        detail: 'O valor para troco deve ser maior ou igual ao total do pedido.',
      });
      await consultar(cardapioCom(['p1'], RESTAURANTE, 50));

      expect(limpo(tela().querySelector('mat-error')!)).toBe(
        'Precisa ser igual ou maior que o total (R$ 107,90).',
      );
      expect(alerta()).toContain(NADA);
    });

    it('no 400 do troco, o erro vai para o campo', async () => {
      const post = await enviar([item('p1', 'Lasanha')], '95,00');
      await recusar(post, 400, {
        errors: [{ campo: 'trocoPara', mensagem: 'Valor para troco inválido.' }],
      });

      expect(limpo(tela().querySelector('mat-error')!)).toBe('Valor para troco inválido.');
      expect(document.activeElement).toBe(tela().querySelector('[formcontrolname=troco]'));
      expect(alerta()).toBe('');
    });

    it('no 400 de outro campo, avisa no topo', async () => {
      const post = await enviar();
      await recusar(post, 400, {
        errors: [{ campo: 'itens', mensagem: 'O pedido deve ter de 1 a 30 itens' }],
      });

      expect(alerta()).toBe(
        `Não foi possível enviar o pedido. O pedido deve ter de 1 a 30 itens. ${NADA}`,
      );
    });

    it('no 401, vai para o login e mantém a sacola', async () => {
      const post = await enviar();
      await recusar(post, 401, {});
      await vi.waitFor(() => expect(url()).toBe('/entrar'));

      expect(guardada().itens).toHaveLength(1);
    });

    it.each(['rede', '500'])(
      'sem resposta (%s), acha o pedido e vai à confirmação',
      async (como) => {
        const post = await enviar();
        if (como === 'rede') await semResposta(post);
        else await recusar(post, 500, {});
        const consulta = await conferencia([resumo()]);

        expect(consulta.headers.get('Authorization')).toContain('Bearer ');
        await chegouNaConfirmacao();
        expect(posts()).toHaveLength(0);
      },
    );

    it.each([
      ['de outro restaurante', { restaurante: { codigo: 'r2', nome: 'Outra' } }],
      ['de outra forma', { formaPagamento: 'PIX' }],
      ['de outro total', { total: 50 }],
      ['anterior ao envio', { criadoEm: new Date(Date.now() - 3600_000).toISOString() }],
    ])('um pedido %s não conta: pode tentar de novo', async (_caso, mudancas) => {
      await semResposta(await enviar());
      await conferencia([resumo(mudancas)]);

      expect(alerta()).toBe('Não foi possível enviar o pedido. Tente de novo.');
      expect(guardada().itens).toHaveLength(1);
      botao().click();
      await estabilizar();
      expect(posts()).toHaveLength(1);
    });

    it('recarregar a página não libera o envio sem resposta', async () => {
      await enviar();
      // A página é recarregada com o `POST` no ar: tudo o que estava em memória se perde.
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          provideRouter(routes),
          provideHttpClient(withInterceptors([autenticacao])),
          provideHttpClientTesting(),
        ],
      });
      http = TestBed.inject(HttpTestingController);
      harness = await RouterTestingHarness.create();
      await ir('/pagamento');
      nome();
      await consultar();

      expect(alerta()).toBe('Não sabemos se o pedido foi registrado.');
      expect(botao().getAttribute('aria-disabled')).toBe('true');
      await clicar('Conferir de novo');
      await conferencia([]);
      expect(botao().getAttribute('aria-disabled')).not.toBe('true');
    });

    it('resposta de sucesso ilegível não é recusa: confere', async () => {
      const post = await enviar();
      // Como o Angular entrega um corpo que não se lê: erro, com o status do sucesso.
      post.error(new ProgressEvent('error'), { status: 201 });
      await estabilizar();
      await conferencia([resumo()]);
      await chegouNaConfirmacao();
    });

    it('o aviso de um produto retirado antes não esconde o motivo da recusa', async () => {
      semear([item('p1', 'Lasanha'), item('fora', 'Nhoque')]);
      logar('CLIENTE');
      await ir('/pagamento');
      nome();
      await consultar();
      tela().querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
      await estabilizar();
      botao().click();
      await estabilizar();
      await recusar(posts()[0], 403, {});

      expect(alerta()).toBe(`Não foi possível enviar o pedido. ${NADA}`);
      expect(document.activeElement).toBe(tela().querySelector('[role=alert]'));
    });

    it('não confere os pedidos com a conta de outra pessoa', async () => {
      const post = await enviar();
      sessionStorage.removeItem('fominha.sessao');
      await semResposta(post);

      http.expectNone((r) => r.method === 'GET' && r.url === '/api/v1/pedidos');
    });

    it('com a conferência também falhando, não deixa enviar até conferir', async () => {
      await semResposta(await enviar());
      await conferencia(null);

      expect(alerta()).toBe('Não sabemos se o pedido foi registrado.');
      botao().click();
      await estabilizar();
      expect(posts()).toHaveLength(0);

      // Sair e voltar não libera o envio.
      await ir('/restaurantes/r1');
      http.expectOne(URL_CARDAPIO).flush(cardapio());
      await ir('/pagamento');
      nome();
      await consultar();
      expect(alerta()).toBe('Não sabemos se o pedido foi registrado.');
      expect(botao().getAttribute('aria-disabled')).toBe('true');

      await clicar('Conferir de novo');
      await conferencia([resumo()]);
      await chegouNaConfirmacao();
    });

    it('conferir de novo sem achar libera o envio', async () => {
      await semResposta(await enviar());
      await conferencia(null);
      await clicar('Conferir de novo');
      await conferencia([]);

      expect(alerta()).toBe('Não foi possível enviar o pedido. Tente de novo.');
      expect(botao().getAttribute('aria-disabled')).not.toBe('true');
    });
  });

  describe('cartão de crédito', () => {
    const RECUSADO = 'Pagamento recusado. Tente outro cartão ou outra forma de pagamento.';
    const CARTAO = {
      numeroDoCartao: '4111 1111 1111 0000',
      validade: '12/2030',
      cvv: '987',
      titular: 'ANA SOUZA',
    };
    const resposta = (status: string) => ({
      ...PEDIDO,
      formaPagamento: 'CARTAO_CREDITO',
      status: status === 'RECUSADO' ? 'CANCELADO' : 'CONFIRMADO',
      pagamento: { status, ultimos4Digitos: '1111', bandeira: 'VISA' },
    });
    const posts = () => http.match((r) => r.method === 'POST' && r.url === '/api/v1/pedidos');
    const campo = (nome: string) =>
      tela().querySelector<HTMLInputElement>(`[formcontrolname=${nome}]`)!;
    const alerta = () => limpo(tela().querySelector('[role=alert]') ?? document.createElement('p'));
    const botao = () => tela().querySelector<HTMLButtonElement>('button[type=submit]')!;
    const forma = async (valor: string) => {
      tela().querySelector<HTMLInputElement>(`input[value=${valor}]`)!.click();
      await estabilizar();
    };

    async function preencher(mudancas: Partial<typeof CARTAO> = {}) {
      semear();
      logar('CLIENTE');
      await ir('/pagamento');
      nome();
      await consultar();
      await forma('CARTAO_CREDITO');
      for (const [chave, valor] of Object.entries({ ...CARTAO, ...mudancas })) {
        digitar(chave, valor);
      }
      await estabilizar();
      botao().click();
      await estabilizar();
    }

    /** Tudo o que fica no navegador e no endereço. */
    const guardado = () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, url()]);
    function semDadosDoCartao() {
      for (const dado of ['4111111111110000', '4111 1111', '12/2030', '987', 'ANA SOUZA']) {
        // O instante da tentativa guardada pode conter os dígitos do CVV por acaso.
        expect(guardado().replace(/desde\\":\d+/g, '')).not.toContain(dado);
      }
    }

    it.each([
      ['numeroDoCartao', '4111', 'O número do cartão tem de 13 a 19 dígitos.'],
      ['numeroDoCartao', '', 'Campo obrigatório.'],
      ['validade', '13/2030', 'Informe a validade como MM/AAAA.'],
      ['validade', '01/2020', 'Cartão vencido.'],
      ['cvv', '12', 'O CVV tem 3 ou 4 dígitos.'],
      ['titular', ' ', 'Campo obrigatório.'],
    ])('com %s "%s", mostra o erro e não envia', async (chave, valor, erro) => {
      await preencher({ [chave]: valor });

      expect(texto()).toContain(erro);
      expect(document.activeElement).toBe(campo(chave));
      expect(posts()).toHaveLength(0);
    });

    it('envia o cartão sem guardá-lo, e mostra os 4 últimos dígitos e a bandeira', async () => {
      await preencher();
      expect(tela().querySelector('[formcontrolname=troco]')).toBeNull();
      semDadosDoCartao();
      const [post] = posts();
      expect(post.request.body.formaPagamento).toBe('CARTAO_CREDITO');
      const { numeroDoCartao: _, ...outros } = CARTAO;
      expect(post.request.body.cartao).toEqual({ ...outros, numero: '4111111111110000' });
      expect(post.request.body).not.toHaveProperty('trocoPara');

      post.flush(resposta('APROVADO'), { status: 201, statusText: 'x' });
      await vi.waitFor(() => expect(url()).toBe('/pedidos/ped-1'));
      await estabilizar();
      nome();
      http.expectOne('/api/v1/pedidos/ped-1').flush(resposta('APROVADO'));
      await estabilizar();

      expect(texto()).toContain('Cartão de crédito · VISA final 1111');
      expect(localStorage.getItem('fominha.sacola')).toBeNull();
      semDadosDoCartao();
    });

    it('recusado: fica na tela com a sacola e o formulário, e o dinheiro vai sem cartão', async () => {
      await preencher();
      posts()[0].flush(resposta('RECUSADO'), { status: 201, statusText: 'x' });
      await estabilizar();

      expect(url()).toBe('/pagamento');
      expect(alerta()).toBe(RECUSADO);
      expect(document.activeElement).toBe(tela().querySelector('[role=alert]'));
      expect(texto()).toContain('2× Lasanha');
      expect(campo('numeroDoCartao').value).toBe(CARTAO.numeroDoCartao);
      semDadosDoCartao();

      await forma('DINHEIRO');
      tela().querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
      await estabilizar();
      botao().click();
      await estabilizar();
      const [post] = posts();
      expect(post.request.body.formaPagamento).toBe('DINHEIRO');
      expect(post.request.body).not.toHaveProperty('cartao');
    });

    const resumo = (codigo: string, status: string) => ({
      codigo,
      restaurante: { codigo: 'r1', nome: 'Cantina' },
      formaPagamento: 'CARTAO_CREDITO',
      status,
      total: 91.9,
      criadoEm: new Date().toISOString(),
    });
    async function conferencia(content: object[] | null) {
      const pedido = http.expectOne((r) => r.method === 'GET' && r.url === '/api/v1/pedidos');
      if (content) pedido.flush({ content, page: 0, size: 20, totalElements: content.length });
      else pedido.error(new ProgressEvent('error'));
      await estabilizar();
    }
    async function detalhe(codigo: string, status: string) {
      http.expectOne(`/api/v1/pedidos/${codigo}`).flush({ ...resposta(status), codigo });
      await estabilizar();
    }
    async function semResposta() {
      posts()[0].error(new ProgressEvent('error'));
      await estabilizar();
    }

    it('sem resposta, a conferência reconhece a recusa e não a conta de novo', async () => {
      await preencher();
      await semResposta();
      await conferencia([resumo('recusado-1', 'CANCELADO')]);
      await detalhe('recusado-1', 'RECUSADO');

      expect(alerta()).toBe(RECUSADO);
      // Vale também depois de recarregar a página.
      expect(sessionStorage.getItem('fominha.pedidos-recusados')).toContain('recusado-1');
      expect(url()).toBe('/pagamento');
      expect(localStorage.getItem('fominha.sacola')).not.toBeNull();

      botao().click();
      await estabilizar();
      await semResposta();
      await conferencia([resumo('recusado-1', 'CANCELADO')]);
      expect(alerta()).toBe('Não foi possível enviar o pedido. Tente de novo.');
    });

    it('sem resposta, um pedido aprovado e depois cancelado não passa por recusado', async () => {
      await preencher();
      await semResposta();
      await conferencia([resumo('ped-1', 'CANCELADO')]);
      await detalhe('ped-1', 'ESTORNADO');

      await vi.waitFor(() => expect(url()).toBe('/pedidos/ped-1'));
      expect(localStorage.getItem('fominha.sacola')).toBeNull();

      await estabilizar();
      nome();
      http.expectOne('/api/v1/pedidos/ped-1').flush(resposta('ESTORNADO'));
    });

    it('sem o detalhe do pedido cancelado, o resultado fica por conferir', async () => {
      await preencher();
      await semResposta();
      await conferencia([resumo('ped-1', 'CANCELADO')]);
      http.expectOne('/api/v1/pedidos/ped-1').error(new ProgressEvent('error'));
      await estabilizar();

      expect(alerta()).toBe('Não sabemos se o pedido foi registrado.');
      expect(sessionStorage.getItem('fominha.pedido-sem-resposta')).not.toBeNull();
    });

    it('avisa no topo o erro do cartão que chega com outra forma escolhida', async () => {
      await preencher();
      await forma('PIX');
      posts()[0].flush(
        { errors: [{ campo: 'cartao.validade', mensagem: 'Cartão vencido na operadora.' }] },
        { status: 400, statusText: 'x' },
      );
      await estabilizar();

      expect(tela().querySelector('[role=alert]')).not.toBeNull();
      expect(document.activeElement).toBe(tela().querySelector('[role=alert]'));
    });

    it('aceita o cartão que vence no mês corrente', async () => {
      const [ano, mes] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })
        .format(new Date())
        .split('-');
      await preencher({ validade: `${mes}/${ano}` });

      expect(posts()).toHaveLength(1);
    });

    it('com a conferência falhando, o que fica guardado não tem o cartão', async () => {
      await preencher();
      await semResposta();
      await conferencia(null);

      expect(alerta()).toBe('Não sabemos se o pedido foi registrado.');
      semDadosDoCartao();
    });

    it('mostra no campo o erro que a API der sobre o cartão', async () => {
      await preencher();
      posts()[0].flush(
        { errors: [{ campo: 'cartao.validade', mensagem: 'Cartão vencido na operadora.' }] },
        { status: 400, statusText: 'x' },
      );
      await estabilizar();

      expect(texto()).toContain('Cartão vencido na operadora.');
      expect(document.activeElement).toBe(campo('validade'));
    });
  });

  describe('outro endereço', () => {
    const OUTRO = {
      cep: '60160-000',
      logradouro: ' Av. Santos Dumont ',
      numero: '50',
      complemento: '',
      bairro: 'Meireles',
      cidade: 'Fortaleza',
    };
    const posts = () => http.match((r) => r.method === 'POST' && r.url === '/api/v1/pedidos');
    const campo = (nome: string) => tela().querySelector<HTMLElement>(`[formcontrolname=${nome}]`);
    const botao = () => tela().querySelector<HTMLButtonElement>('button[type=submit]')!;
    const escolher = async (valor: string) => {
      tela().querySelector<HTMLInputElement>(`input[value=${valor}]`)!.click();
      await estabilizar();
    };
    async function confirmar() {
      botao().click();
      await estabilizar();
    }
    async function uf(sigla: string) {
      campo('uf')!.click();
      await estabilizar();
      [...document.querySelectorAll<HTMLElement>('mat-option')]
        .find((o) => limpo(o) === sigla)!
        .click();
      await estabilizar();
    }
    async function abrir() {
      semear();
      logar('CLIENTE');
      await ir('/pagamento');
      nome();
      await consultar();
      // Dinheiro sem troco: o que se testa aqui é o endereço.
      tela().querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
      await estabilizar();
    }
    async function preencher() {
      await escolher('OUTRO');
      for (const [chave, valor] of Object.entries(OUTRO)) digitar(chave, valor);
      await uf('CE');
    }

    it('com o endereço do cadastro, o pedido não leva endereço', async () => {
      await abrir();
      expect(texto()).toContain('Só para este pedido. Seu cadastro não muda.');
      expect(campo('cep')).toBeNull();
      await confirmar();

      expect(posts()[0].request.body).not.toHaveProperty('enderecoEntrega');
    });

    it('com campos vazios, mostra os erros, foca o primeiro e não envia', async () => {
      await abrir();
      await escolher('OUTRO');
      await confirmar();

      expect(texto()).toContain('Campo obrigatório.');
      expect(texto()).toContain('Selecione a UF.');
      expect(document.activeElement).toBe(campo('cep'));
      expect(posts()).toHaveLength(0);
    });

    it('leva o endereço informado, sem guardá-lo no navegador', async () => {
      await abrir();
      await preencher();
      await confirmar();

      expect(posts()[0].request.body.enderecoEntrega).toEqual({
        cep: '60160-000',
        logradouro: 'Av. Santos Dumont',
        numero: '50',
        bairro: 'Meireles',
        cidade: 'Fortaleza',
        uf: 'CE',
      });
      expect(JSON.stringify({ ...sessionStorage })).not.toContain('Meireles');
    });

    it('de volta ao endereço do cadastro, os campos não bloqueiam o envio', async () => {
      await abrir();
      await escolher('OUTRO');
      await confirmar();
      await escolher('CADASTRO');
      expect(campo('cep')).toBeNull();
      await confirmar();

      expect(posts()[0].request.body).not.toHaveProperty('enderecoEntrega');
    });

    it('ao voltar durante o envio, mantém o outro endereço para o reenvio', async () => {
      await abrir();
      await preencher();
      digitar('complemento', 'Sala 4');
      await confirmar();
      const [primeiro] = posts();
      await ir('/restaurantes/r1');
      nome();
      await consultar();
      await ir('/pagamento');
      nome();
      await consultar();

      expect(campo('logradouro')).not.toBeNull();
      primeiro.flush({}, { status: 422, statusText: 'x' });
      await estabilizar();
      await consultar();
      // Ao voltar, a forma é dinheiro e o troco volta a ser pedido.
      tela().querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
      await estabilizar();
      await confirmar();

      expect(posts()[0].request.body.enderecoEntrega).toEqual(
        primeiro.request.body.enderecoEntrega,
      );
    });

    it('com o resultado por conferir, voltar mantém o outro endereço para o reenvio', async () => {
      const lista = () => http.expectOne((r) => r.method === 'GET' && r.url === '/api/v1/pedidos');
      await abrir();
      await preencher();
      await confirmar();
      const [primeiro] = posts();
      primeiro.error(new ProgressEvent('error'));
      await estabilizar();
      lista().error(new ProgressEvent('error'));
      await estabilizar();

      await ir('/restaurantes/r1');
      nome();
      await consultar();
      await ir('/pagamento');
      nome();
      await consultar();
      expect(campo('logradouro')).not.toBeNull();

      await clicar('Conferir de novo');
      lista().flush({ content: [], page: 0, size: 20, totalElements: 0 });
      await estabilizar();
      tela().querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
      await estabilizar();
      await confirmar();

      expect(posts()[0].request.body.enderecoEntrega).toEqual(
        primeiro.request.body.enderecoEntrega,
      );
    });

    it('preenchido e abandonado, o outro endereço não vai no pedido', async () => {
      await abrir();
      await preencher();
      await escolher('CADASTRO');
      await confirmar();

      expect(posts()[0].request.body).not.toHaveProperty('enderecoEntrega');
    });

    it('mostra no campo o erro que a API der sobre o endereço', async () => {
      await abrir();
      await preencher();
      await confirmar();
      posts()[0].flush(
        { errors: [{ campo: 'enderecoEntrega.numero', mensagem: 'Número inválido.' }] },
        { status: 400, statusText: 'x' },
      );
      await estabilizar();

      expect(texto()).toContain('Número inválido.');
      expect(document.activeElement).toBe(campo('numero'));
    });
  });

  describe('confirmação do pedido', () => {
    it('mostra o pedido ao recarregar, e avisa quando ele não existe', async () => {
      logar('CLIENTE');
      await ir('/pedidos/outro');
      nome();
      http.expectOne('/api/v1/pedidos/outro').flush({}, { status: 404, statusText: 'x' });
      await estabilizar();

      expect(texto()).toContain('Pedido não encontrado.');
    });

    it('tenta de novo depois de uma falha', async () => {
      logar('CLIENTE');
      await ir('/pedidos/ped-1');
      nome();
      http.expectOne('/api/v1/pedidos/ped-1').flush({}, { status: 500, statusText: 'x' });
      await estabilizar();
      await clicar('Tentar novamente');
      http.expectOne('/api/v1/pedidos/ped-1').flush(PEDIDO);
      await estabilizar();

      expect(texto()).toContain('2× Lasanha');
    });

    it('pede o login ao visitante e volta ao mesmo pedido', async () => {
      await ir('/pedidos/ped-1');
      expect(url()).toBe('/entrar');
      await entrarComoCliente();

      expect(url()).toBe('/pedidos/ped-1');
      nome();
      http.expectOne('/api/v1/pedidos/ped-1').flush(PEDIDO);
    });

    it.each([
      ['RESTAURANTE', '/meu-restaurante'],
      ['ADMIN', '/admin/restaurantes'],
      ['ENTREGADOR', '/inicio'],
    ])('leva o perfil %s para fora', async (grupo, destino) => {
      logar(grupo);
      await ir('/pedidos/ped-1');

      expect(url()).toBe(destino);
      http.match(() => true);
    });
  });
});

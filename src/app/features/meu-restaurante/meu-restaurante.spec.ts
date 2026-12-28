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

const DADOS = {
  codigo: 'r1',
  nome: 'Cantina do Carlos',
  cnpj: '12345678000190',
  endereco: {
    logradouro: 'Avenida Dom Luís',
    numero: '500',
    complemento: 'Loja 2' as string | null,
    bairro: 'Meireles',
    cidade: 'Fortaleza',
    uf: 'CE',
    cep: '60115170',
  },
  taxaEntrega: 7.9,
  status: 'ATIVO',
  aberto: false,
  emailResponsavel: 'carlos@cantina.com.br',
};

describe('Meu restaurante', () => {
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
    // As contagens têm os seus próprios testes; nos outros, ficam sem resposta.
    http.match((r) => r.method === 'GET' && r.url.startsWith('/api/v1/restaurantes/me/'));
    http.verify();
    vi.useRealTimers();
  });

  const url = () => TestBed.inject(Router).url;
  const estabilizar = () => harness.fixture.whenStable();
  const tela = () => harness.routeNativeElement!;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const botao = (nome: string) =>
    [...tela().querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent!.includes(nome),
    )!;
  /** O valor ao lado de um rótulo em "Dados do restaurante". */
  const dado = (rotulo: string) =>
    [...tela().querySelectorAll('dt')]
      .find((dt) => dt.textContent!.trim() === rotulo)!
      .nextElementSibling!.textContent!.replace(/\s+/g, ' ')
      .trim();

  async function entrarComo(jwt = DONO, caminho = '/meu-restaurante') {
    TestBed.inject(Sessao).iniciar({ token: jwt, expiresIn: 3600 });
    await harness.navigateByUrl(caminho);
    await estabilizar();
  }

  const pedido = () => http.expectOne({ method: 'GET', url: '/api/v1/restaurantes/me' });

  async function responder(corpo: object | null = DADOS, status = 200) {
    pedido().flush(corpo, { status, statusText: 'x' });
    await estabilizar();
  }

  it('busca o restaurante com o token e anuncia o carregamento', async () => {
    const anunciar = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');
    await entrarComo();

    const req = pedido();
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${DONO}`);
    expect(texto()).toContain('Carregando seu restaurante…');
    expect(anunciar).toHaveBeenCalledWith('Carregando seu restaurante…', 1000);
    req.flush(DADOS);
  });

  it('mostra o nome e os dados formatados', async () => {
    await entrarComo();
    await responder();

    expect(tela().querySelector('h1')!.textContent!.trim()).toBe('Cantina do Carlos');
    expect(dado('CNPJ')).toBe('12.345.678/0001-90');
    expect(dado('Taxa de entrega')).toBe('R$ 7,90');
    expect(dado('Endereço')).toBe(
      'Avenida Dom Luís, 500, Loja 2 · Meireles · Fortaleza/CE · 60115-170',
    );
    expect(dado('Responsável')).toBe('carlos@cantina.com.br');
  });

  it('sem complemento e sem taxa', async () => {
    await entrarComo();
    await responder({
      ...DADOS,
      taxaEntrega: 0,
      endereco: { ...DADOS.endereco, complemento: null },
    });

    expect(dado('Endereço')).toBe('Avenida Dom Luís, 500 · Meireles · Fortaleza/CE · 60115-170');
    expect(dado('Taxa de entrega')).toBe('R$ 0,00');
  });

  it.each([
    ['PENDENTE_APROVACAO', 'Pendente de aprovação', 'O Admin ainda não aprovou seu restaurante.'],
    ['ATIVO', 'Ativo', 'Seu restaurante aparece na lista pública.'],
    ['BLOQUEADO', 'Bloqueado', 'O Admin bloqueou seu restaurante e ele foi fechado.'],
  ])('%s mostra o selo "%s" e o aviso', async (status, selo, aviso) => {
    await entrarComo();
    await responder({ ...DADOS, status });

    expect(tela().querySelector('.selo')!.textContent!.trim()).toBe(selo);
    expect(tela().querySelector('.aviso')!.textContent).toContain(aviso);
  });

  it('tem no menu Meu restaurante, Cardápio e Sair', async () => {
    await entrarComo();
    await responder();

    const itens = [...tela().querySelectorAll('nav a, nav button')];
    expect(itens.map((i) => i.textContent!.trim())).toEqual([
      'Meu restaurante',
      'Cardápio',
      'Sair',
    ]);
    expect(itens[0].getAttribute('aria-current')).toBe('page');

    botao('Sair').click();
    await estabilizar();
    expect(url()).toBe('/entrar');
    expect(sessionStorage.length).toBe(0);
  });

  it('leva ao cardápio pelo menu', async () => {
    await entrarComo();
    await responder();

    tela().querySelector<HTMLAnchorElement>('nav a[href="/meu-restaurante/cardapio"]')!.click();
    await estabilizar();

    expect(url()).toBe('/meu-restaurante/cardapio');
    http.match(() => true);
  });

  it('numa falha, avisa e tenta de novo', async () => {
    await entrarComo();
    await responder(null, 500);

    expect(tela().querySelector('[role=alert]')!.textContent).toContain(
      'Não foi possível carregar seu restaurante.',
    );
    botao('Tentar novamente').click();
    await estabilizar();
    await responder();

    expect(tela().querySelector('[role=alert]')).toBeNull();
    expect(dado('CNPJ')).toBe('12.345.678/0001-90');
  });

  it('depois de tentar de novo, o foco vai para o título, que fica na tela', async () => {
    await entrarComo();
    await responder(null, 500);
    const titulo = tela().querySelector('h1');
    botao('Tentar novamente').click();
    await estabilizar();
    await responder();

    expect(document.activeElement).toBe(titulo);
    expect(titulo!.textContent!.trim()).toBe('Cantina do Carlos');
  });

  it('ao abrir a tela, não tira o foco de onde está', async () => {
    await entrarComo();
    await responder();

    expect(document.activeElement).not.toBe(tela().querySelector('h1'));
  });

  it('dá nome às seções pelos seus títulos', async () => {
    await entrarComo();
    await responder();

    const nomes = [...tela().querySelectorAll('[aria-labelledby]')].map(
      (e) => tela().querySelector(`#${e.getAttribute('aria-labelledby')}`)?.textContent,
    );
    expect(nomes).toEqual(['Receber pedidos', 'Dados do restaurante']);
  });

  it('com 401, vai para o login sem mostrar a falha de carregamento', async () => {
    await entrarComo();
    pedido().flush(null, { status: 401, statusText: 'x' });
    harness.fixture.detectChanges();
    expect(texto()).not.toContain('Não foi possível carregar');
    await estabilizar();

    expect(url()).toBe('/entrar');
    expect(texto()).toContain('Sua sessão expirou.');
  });

  it('quando a sessão vence com a tela aberta, volta ao login', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await entrarComo();
    await responder();
    await vi.advanceTimersByTimeAsync(3_601_000);
    await estabilizar();

    expect(url()).toBe('/entrar');
    expect(texto()).toContain('Sua sessão expirou.');
  });

  it.each(['/meu-restaurante', '/inicio', '/entrar'])(
    'o restaurante em %s fica em Meu restaurante',
    async (caminho) => {
      await entrarComo(DONO, caminho);

      expect(url()).toBe('/meu-restaurante');
      await responder();
    },
  );

  it.each([
    ['CLIENTE', '/'],
    ['ENTREGADOR', '/inicio'],
    ['ADMIN', '/admin/restaurantes'],
  ])('%s não abre a tela nem busca; vai para %s', async (grupo, destino) => {
    await entrarComo(token(grupo));

    expect(url()).toBe(destino);
    http
      .match('/api/v1/clientes/me')
      .forEach((r) => r.flush(null, { status: 500, statusText: 'x' }));
    http.match((r) => r.url === '/api/v1/admin/restaurantes');
    http.match((r) => r.url === '/api/v1/restaurantes');
    http.expectNone('/api/v1/restaurantes/me');
  });

  it('sem sessão, vai para o login', async () => {
    await harness.navigateByUrl('/meu-restaurante');
    await estabilizar();

    expect(url()).toBe('/entrar');
  });

  describe('receber pedidos', () => {
    const chave = () => tela().querySelector<HTMLButtonElement>('button[role=switch]')!;
    const ligada = () => chave().getAttribute('aria-checked') === 'true';
    const rotulo = () => tela().querySelector('.estado')!.textContent!.trim();
    const alerta = () => tela().querySelector('[role=alert]')?.textContent?.trim();
    const mudanca = () =>
      http.expectOne({ method: 'PATCH', url: '/api/v1/restaurantes/me/abertura' });

    async function abrir(extra: object = {}) {
      await entrarComo();
      await responder({ ...DADOS, ...extra });
    }

    async function acionar() {
      chave().click();
      await estabilizar();
    }

    async function concluir(corpo: object | null, status = 200) {
      mudanca().flush(corpo, { status, statusText: 'x' });
      await estabilizar();
    }

    it.each([
      [false, 'Fechado'],
      [true, 'Aberto'],
    ])('com aberto=%s mostra "%s"', async (aberto, esperado) => {
      await abrir({ aberto });

      expect(ligada()).toBe(aberto);
      expect(rotulo()).toBe(esperado);
      expect(chave().getAttribute('aria-label')).toBe('Restaurante aberto');
      expect(texto()).toContain('Aberto: clientes podem pedir.');
    });

    it('abre e fecha, com o token, e o rótulo acompanha a resposta', async () => {
      await abrir();
      await acionar();

      expect(rotulo()).toBe('Fechado');
      const req = mudanca();
      expect(req.request.body).toEqual({ aberto: true });
      expect(req.request.headers.get('Authorization')).toBe(`Bearer ${DONO}`);
      req.flush({ ...DADOS, aberto: true });
      await estabilizar();
      expect(rotulo()).toBe('Aberto');
      expect(ligada()).toBe(true);

      await acionar();
      const volta = mudanca();
      expect(volta.request.body).toEqual({ aberto: false });
      volta.flush(DADOS);
      await estabilizar();
      expect(rotulo()).toBe('Fechado');
      expect(ligada()).toBe(false);
    });

    it.each([
      ['PENDENTE_APROVACAO', 'Só é possível abrir depois da aprovação.'],
      ['BLOQUEADO', 'Restaurante bloqueado não pode abrir. Quando reativado, ele volta fechado.'],
    ])('%s não deixa abrir', async (status, explicacao) => {
      await abrir({ status });
      await acionar();

      expect(chave().getAttribute('aria-disabled')).toBe('true');
      expect(ligada()).toBe(false);
      expect(rotulo()).toBe('Fechado');
      expect(texto()).toContain(explicacao);
    });

    it('não envia duas vezes', async () => {
      await abrir();
      await acionar();
      await acionar();

      expect(ligada()).toBe(true);
      await concluir({ ...DADOS, aberto: true });
      expect(ligada()).toBe(true);
    });

    it('numa falha, a chave volta e a tela avisa; a próxima tentativa limpa o aviso', async () => {
      await abrir();
      await acionar();
      await concluir(null, 500);

      expect(ligada()).toBe(false);
      expect(rotulo()).toBe('Fechado');
      expect(alerta()).toBe('Não foi possível alterar. Tente novamente.');

      await acionar();
      expect(alerta()).toBeUndefined();
      await concluir({ ...DADOS, aberto: true });
      expect(rotulo()).toBe('Aberto');
    });

    it('com 422, busca de novo e mostra a situação atual', async () => {
      await abrir();
      await acionar();
      await concluir(null, 422);
      await responder({ ...DADOS, status: 'BLOQUEADO' });

      expect(tela().querySelector('.selo')!.textContent!.trim()).toBe('Bloqueado');
      expect(chave().getAttribute('aria-disabled')).toBe('true');
      expect(chave().disabled).toBe(false);
      expect(ligada()).toBe(false);
      expect(alerta()).toBe('Seu restaurante não pode abrir agora.');
    });

    it('com 422 e a nova busca falhando, mantém os dados e avisa', async () => {
      await abrir();
      await acionar();
      await concluir(null, 422);
      await responder(null, 500);

      expect(dado('CNPJ')).toBe('12.345.678/0001-90');
      expect(ligada()).toBe(false);
      expect(alerta()).toBe('Não foi possível alterar. Tente novamente.');
    });

    it.each([
      [false, 'Restaurante aberto.'],
      [true, 'Restaurante fechado.'],
    ])('anuncia a mudança a partir de aberto=%s', async (aberto, anuncio) => {
      await abrir({ aberto });
      const anunciar = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');
      await acionar();
      expect(anunciar).not.toHaveBeenCalled();
      await concluir({ ...DADOS, aberto: !aberto });

      expect(anunciar).toHaveBeenCalledExactlyOnceWith(anuncio, 1000);
    });

    it('não anuncia mudança quando ela falha', async () => {
      await abrir();
      const anunciar = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');
      await acionar();
      await concluir(null, 500);

      expect(anunciar).not.toHaveBeenCalled();
    });

    it('com 401, vai para o login sem avisar falha', async () => {
      await abrir();
      await acionar();
      mudanca().flush(null, { status: 401, statusText: 'x' });
      harness.fixture.detectChanges();

      expect(texto()).not.toContain('Não foi possível alterar.');
      await estabilizar();
      expect(url()).toBe('/entrar');
    });
  });

  describe('números', () => {
    const contagem = (caminho: string) =>
      http.expectOne((r) => r.url === `/api/v1/restaurantes/me/${caminho}`);
    const cartoes = () =>
      [...tela().querySelectorAll('.numero')].map((c) =>
        [...c.children].map((parte) => parte.textContent!.trim()),
      );
    const pagina = (total: number) => ({ content: [], page: 0, size: 1, totalElements: total });

    async function contar(pedidos: number, categorias: number, produtos: number) {
      contagem('pedidos').flush(pagina(pedidos));
      contagem('categorias').flush(Array.from({ length: categorias }, () => ({})));
      contagem('produtos').flush(pagina(produtos));
      await estabilizar();
    }

    async function abrir(extra: object = {}) {
      await entrarComo();
      await responder({ ...DADOS, ...extra });
    }

    it('pede só o total, com o token', async () => {
      await abrir();

      const pedidos = contagem('pedidos');
      expect(pedidos.request.params.toString()).toBe('status=CONFIRMADO&page=0&size=1');
      expect(pedidos.request.headers.get('Authorization')).toBe(`Bearer ${DONO}`);
      const produtos = contagem('produtos');
      expect(produtos.request.params.toString()).toBe('page=0&size=1');
      expect(produtos.request.headers.get('Authorization')).toBe(`Bearer ${DONO}`);
      expect(contagem('categorias').request.headers.get('Authorization')).toBe(`Bearer ${DONO}`);
    });

    it('mostra os totais, sem link', async () => {
      await abrir();
      await contar(25, 4, 9);

      expect(cartoes()).toEqual([
        ['25', 'pedidos aguardando aceite'],
        ['4 · 9', 'categorias · produtos no cardápio'],
      ]);
      expect(tela().querySelector('.numeros a')).toBeNull();
    });

    it.each([
      [0, 'pedidos aguardando aceite', 'categorias · produtos no cardápio'],
      [1, 'pedido aguardando aceite', 'categoria · produto no cardápio'],
      [2, 'pedidos aguardando aceite', 'categorias · produtos no cardápio'],
    ])('com %i usa o texto certo', async (n, pedidos, cardapio) => {
      await abrir();
      await contar(n, n, n);

      expect(cartoes().map(([, legenda]) => legenda)).toEqual([pedidos, cardapio]);
    });

    it('aparecem também no restaurante bloqueado', async () => {
      await abrir({ status: 'BLOQUEADO' });
      await contar(3, 1, 2);

      expect(cartoes()).toEqual([
        ['3', 'pedidos aguardando aceite'],
        ['1 · 2', 'categoria · produtos no cardápio'],
      ]);
    });

    it('antes da resposta mostra um traço, sem segurar os dados', async () => {
      await abrir();

      expect(cartoes().map(([numero]) => numero)).toEqual(['–', '– · –']);
      expect(dado('CNPJ')).toBe('12.345.678/0001-90');
    });

    it('a falha numa contagem não esconde os dados nem as outras', async () => {
      await abrir();
      contagem('pedidos').flush(null, { status: 500, statusText: 'x' });
      contagem('categorias').flush(null, { status: 500, statusText: 'x' });
      contagem('produtos').flush(pagina(9));
      await estabilizar();

      expect(cartoes().map(([numero]) => numero)).toEqual(['–', '– · 9']);
      expect(dado('CNPJ')).toBe('12.345.678/0001-90');
      expect(tela().querySelector('[role=alert]')).toBeNull();
    });

    it('com 401 numa contagem, vai para o login', async () => {
      await abrir();
      contagem('pedidos').flush(null, { status: 401, statusText: 'x' });
      await estabilizar();

      expect(url()).toBe('/entrar');
      expect(sessionStorage.length).toBe(0);
    });

    it('uma contagem da tentativa anterior não sobrescreve a nova', async () => {
      await entrarComo();
      const antigas = ['pedidos', 'categorias', 'produtos'].map(contagem);
      await responder(null, 500);
      botao('Tentar novamente').click();
      await estabilizar();

      expect(antigas.map((r) => r.cancelled)).toEqual([true, true, true]);
      await responder();
      await contar(7, 1, 1);
    });

    it('abrir ou fechar não conta de novo', async () => {
      await abrir();
      await contar(1, 1, 1);
      tela().querySelector<HTMLButtonElement>('button[role=switch]')!.click();
      await estabilizar();
      http
        .expectOne({ method: 'PATCH', url: '/api/v1/restaurantes/me/abertura' })
        .flush({ ...DADOS, aberto: true });
      await estabilizar();

      http.expectNone((r) => r.method === 'GET');
    });

    it('tentar de novo também conta de novo', async () => {
      await entrarComo();
      http
        .match((r) => r.url.startsWith('/api/v1/restaurantes/me/'))
        .forEach((r) => r.flush(null, { status: 500, statusText: 'x' }));
      await responder(null, 500);
      botao('Tentar novamente').click();
      await estabilizar();
      await responder();
      await contar(7, 1, 1);

      expect(cartoes()[0][0]).toBe('7');
    });
  });
});

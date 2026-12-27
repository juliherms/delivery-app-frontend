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

  it('tem no menu só Meu restaurante e Sair', async () => {
    await entrarComo();
    await responder();

    const itens = [...tela().querySelectorAll('nav a, nav button')];
    expect(itens.map((i) => i.textContent!.trim())).toEqual(['Meu restaurante', 'Sair']);
    expect(itens[0].getAttribute('aria-current')).toBe('page');

    botao('Sair').click();
    await estabilizar();
    expect(url()).toBe('/entrar');
    expect(sessionStorage.length).toBe(0);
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
    ['CLIENTE', '/minha-conta'],
    ['ENTREGADOR', '/inicio'],
    ['ADMIN', '/inicio'],
  ])('%s não abre a tela nem busca; vai para %s', async (grupo, destino) => {
    await entrarComo(token(grupo));

    expect(url()).toBe(destino);
    http
      .match('/api/v1/clientes/me')
      .forEach((r) => r.flush(null, { status: 500, statusText: 'x' }));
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

      expect(chave().disabled).toBe(true);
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
      expect(chave().disabled).toBe(true);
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
});

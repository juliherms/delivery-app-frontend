import { LiveAnnouncer } from '@angular/cdk/a11y';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { autenticacao } from '../../core/auth/autenticacao';
import { Sessao } from '../../core/auth/sessao';
import { UltimaConsultaDePedidos } from '../../shared/pedidos/pedidos';

function token(grupo: string): string {
  const corpo = btoa(JSON.stringify({ email: 'ana@exemplo.com', groups: [grupo] })).replace(
    /=+$/,
    '',
  );
  return `cabecalho.${corpo}.assinatura`;
}

const CODIGO = '7f3a2c10-1111-2222-3333-444455556666';
const resumo = (mudancas: object = {}) => ({
  codigo: CODIGO,
  restaurante: { codigo: 'r1', nome: 'Cantina do Carlos' },
  status: 'CONFIRMADO',
  formaPagamento: 'DINHEIRO',
  total: 62.9,
  criadoEm: new Date(new Date().getFullYear(), 11, 20, 19, 42).toISOString(),
  ...mudancas,
});
const pagina = (content: object[], totalElements = content.length, page = 0) => ({
  content,
  page,
  size: 20,
  totalElements,
});

describe('Meus pedidos', { timeout: 15_000 }, () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let anunciar: ReturnType<typeof vi.spyOn>;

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
    anunciar = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce').mockResolvedValue(undefined);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => http.verify({ ignoreCancelled: true }));

  const url = () => TestBed.inject(Router).url;
  const estabilizar = () => harness.fixture.whenStable();
  const tela = () => harness.routeNativeElement!;
  const limpo = (e: Element) => e.textContent!.replace(/\s+/g, ' ').trim();
  const texto = () => limpo(tela());
  const logar = (grupo = 'CLIENTE') =>
    TestBed.inject(Sessao).iniciar({ token: token(grupo), expiresIn: 3600 });
  const nome = () =>
    http
      .match('/api/v1/clientes/me')
      .filter((r) => !r.cancelled)
      .forEach((r) => r.flush({ nome: 'Ana', enderecos: [] }));
  const consulta = () => http.expectOne((r) => r.url === '/api/v1/pedidos');

  async function ir(caminho: string) {
    await harness.navigateByUrl(caminho);
    await estabilizar();
  }
  async function responder(corpo: object = pagina([resumo()])) {
    consulta().flush(corpo);
    await estabilizar();
  }
  async function abrir(corpo?: object, caminho = '/pedidos') {
    logar();
    await ir(caminho);
    nome();
    await responder(corpo);
  }
  const botao = (rotulo: string) =>
    [...tela().querySelectorAll<HTMLElement>('button')].find((b) => limpo(b) === rotulo)!;
  async function clicar(rotulo: string) {
    botao(rotulo).click();
    await estabilizar();
  }

  it('pede o login ao visitante, sem consultar, e guarda o destino', async () => {
    await ir('/pedidos');

    expect(url()).toBe('/entrar');
    expect(sessionStorage.getItem('fominha.destino')).toContain('/pedidos');
  });

  it.each([
    ['RESTAURANTE', '/meu-restaurante'],
    ['ADMIN', '/admin/restaurantes'],
    ['ENTREGADOR', '/inicio'],
  ])('leva o perfil %s para fora', async (grupo, destino) => {
    logar(grupo);
    await ir('/pedidos');

    expect(url()).toBe(destino);
    http.match(() => true);
  });

  it('depois do login, volta à lista com o filtro que estava no endereço', async () => {
    await ir('/pedidos?status=CONFIRMADO');
    const digitar = (campo: string, valor: string) => {
      const entrada = tela().querySelector<HTMLInputElement>(`[formcontrolname=${campo}]`)!;
      entrada.value = valor;
      entrada.dispatchEvent(new Event('input'));
    };
    digitar('email', 'ana@exemplo.com');
    digitar('senha', 'minhasenha');
    await clicar('Entrar');
    http.expectOne('/api/v1/auth/login').flush({ desafio: 'd1' });
    await estabilizar();
    digitar('codigo', '123456');
    await clicar('Confirmar');
    http
      .expectOne('/api/v1/auth/mfa/verificar')
      .flush({ token: token('CLIENTE'), expiresIn: 3600 });
    await vi.waitFor(() => expect(url()).toBe('/pedidos?status=CONFIRMADO'));
    await estabilizar();
    nome();
    await responder();
  });

  it('se a troca de página falha, o foco vai para o título', async () => {
    await abrir(pagina([resumo()], 25));
    botao('Próxima').focus();
    await clicar('Próxima');
    consulta().flush({}, { status: 500, statusText: 'x' });
    await estabilizar();

    expect(document.activeElement).toBe(tela().querySelector('h1'));
  });

  it('o filtro de uma conta não passa para outra', async () => {
    await abrir(undefined, '/pedidos?status=CANCELADO');
    TestBed.inject(Sessao).iniciar({
      token: `a.${btoa(JSON.stringify({ email: 'bia@exemplo.com', groups: ['CLIENTE'] }))}.b`,
      expiresIn: 3600,
    });
    await ir(`/pedidos/${CODIGO}`);
    nome();
    http.expectOne(`/api/v1/pedidos/${CODIGO}`).flush({}, { status: 500, statusText: 'x' });
    await estabilizar();

    expect(TestBed.inject(UltimaConsultaDePedidos).parametros).toEqual({});
  });

  it('mostra número curto, restaurante, data, total e status, e leva ao pedido', async () => {
    await abrir(
      pagina([
        resumo(),
        resumo({
          codigo: '91b04e00-1111-2222-3333-444455556666',
          status: 'PRONTO_PARA_RETIRADA',
          criadoEm: new Date(2020, 0, 5, 8, 3).toISOString(),
        }),
      ]),
    );

    const celulas = [...tela().querySelectorAll('tbody tr')].map((linha) =>
      [...linha.querySelectorAll('th, td')].map(limpo).slice(0, 5),
    );
    expect(celulas).toEqual([
      ['#7F3A2C', 'Cantina do Carlos', '20/12 · 19:42', 'R$ 62,90', 'Confirmado'],
      ['#91B04E', 'Cantina do Carlos', '05/01/2020 · 08:03', 'R$ 62,90', 'Pronto para retirada'],
    ]);
    expect(tela().querySelector('tbody th a')!.getAttribute('href')).toBe(`/pedidos/${CODIGO}`);
    expect(texto()).toContain('1–2 de 2');
    expect(botao('Próxima')).toBeUndefined();
    expect(anunciar).toHaveBeenLastCalledWith('2 pedidos.');
    const menu = tela().querySelector('nav a[aria-current]')!;
    expect(limpo(menu)).toBe('Meus pedidos');
  });

  it('consulta a primeira página, sem filtro, do token do cliente', async () => {
    logar();
    await ir('/pedidos');
    nome();
    const pedido = consulta();

    expect(pedido.request.params.get('page')).toBe('0');
    expect(pedido.request.params.get('size')).toBe('20');
    expect(pedido.request.params.has('status')).toBe(false);
    expect(pedido.request.headers.get('Authorization')).toContain('Bearer ');
    expect(texto()).toContain('Carregando pedidos…');
    pedido.flush(pagina([]));
    await estabilizar();
  });

  it('oferece todos os status da API, e filtra pelo escolhido', async () => {
    await abrir();
    const filtros = [...tela().querySelectorAll('[role=group] button')].map(limpo);
    expect(filtros).toEqual([
      'Todos',
      'Aguardando pagamento',
      'Confirmados',
      'Em preparo',
      'Prontos para retirada',
      'Entregador a caminho',
      'Saiu para entrega',
      'Entregues',
      'Cancelados',
    ]);

    await clicar('Saiu para entrega');
    const pedido = consulta();
    expect(pedido.request.params.get('status')).toBe('SAIU_PARA_ENTREGA');
    pedido.flush(pagina([]));
    await estabilizar();

    expect(url()).toBe('/pedidos?status=SAIU_PARA_ENTREGA');
    expect(botao('Saiu para entrega').getAttribute('aria-pressed')).toBe('true');
    expect(texto()).toContain('Nenhum pedido saiu para entrega.');
    expect(anunciar).toHaveBeenLastCalledWith('Nenhum pedido saiu para entrega.');
  });

  it('sem pedido nenhum, convida a ver os restaurantes', async () => {
    await abrir(pagina([]));

    expect(texto()).toContain('Você ainda não fez pedidos.');
    expect([...tela().querySelectorAll('a')].map(limpo)).toContain('Ver restaurantes');
  });

  it('pagina de 20 em 20, mantendo o filtro, sem perder o foco', async () => {
    await abrir(pagina([resumo()], 25));
    botao('Próxima').focus();
    await clicar('Próxima');
    const segunda = consulta();
    expect(segunda.request.params.get('page')).toBe('1');
    const resto = [1, 2, 3, 4, 5].map((n) => resumo({ codigo: `${n}${CODIGO.slice(1)}` }));
    segunda.flush(pagina(resto, 25, 1));
    await estabilizar();

    expect(url()).toBe('/pedidos?pagina=2');
    expect(texto()).toContain('21–25 de 25');
    expect(document.activeElement).toBe(botao('Próxima'));
    expect(botao('Próxima').getAttribute('aria-disabled')).toBe('true');
  });

  it('com a página além do fim, vai para a última', async () => {
    await abrir(pagina([], 25, 7), '/pedidos?pagina=8');
    const ultima = consulta();
    expect(ultima.request.params.get('page')).toBe('1');
    ultima.flush(pagina([resumo()], 25, 1));
    await estabilizar();
  });

  it('ignora filtro e página inválidos no endereço', async () => {
    logar();
    await ir('/pedidos?status=XYZ&pagina=-3');
    nome();
    const pedido = consulta();

    expect(pedido.request.params.has('status')).toBe(false);
    expect(pedido.request.params.get('page')).toBe('0');
    pedido.flush(pagina([]));
    await estabilizar();
  });

  it('avisa a falha e tenta de novo, com o foco no título', async () => {
    logar();
    await ir('/pedidos');
    nome();
    consulta().flush({}, { status: 500, statusText: 'x' });
    await estabilizar();

    expect(limpo(tela().querySelector('[role=alert]')!)).toBe(
      'Não foi possível carregar seus pedidos.',
    );
    await clicar('Tentar novamente');
    expect(document.activeElement).toBe(tela().querySelector('h1'));
    await responder();
    expect(texto()).toContain('#7F3A2C');
  });

  it('do pedido, volta à lista com o filtro de antes', async () => {
    await abrir(undefined, '/pedidos?status=CONFIRMADO');
    await ir(`/pedidos/${CODIGO}`);
    nome();
    http.expectOne(`/api/v1/pedidos/${CODIGO}`).flush({
      ...resumo(),
      itens: [],
      enderecoEntrega: { logradouro: 'Rua', numero: '1', bairro: 'B', cidade: 'C', uf: 'CE' },
      subtotal: 55,
      taxaEntrega: 7.9,
    });
    await estabilizar();

    expect(texto()).toContain('Número #7F3A2C');
    const voltar = [...tela().querySelectorAll('a')].find((a) => limpo(a) === '← Meus pedidos')!;
    expect(voltar.getAttribute('href')).toBe('/pedidos?status=CONFIRMADO');
  });
});

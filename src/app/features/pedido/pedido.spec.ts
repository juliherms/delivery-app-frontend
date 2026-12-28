import { LiveAnnouncer } from '@angular/cdk/a11y';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { autenticacao } from '../../core/auth/autenticacao';
import { Sessao } from '../../core/auth/sessao';

const URL_PEDIDO = '/api/v1/pedidos/ped-1';
const CODIGO_PIX = '00020126EXEMPLOPIXSIMULADO6304ABCD';
const VENCE_EM = new Date(2030, 0, 1, 12, 45).toISOString();

const pedido = (status = 'AGUARDANDO_PAGAMENTO', pagamento = 'PENDENTE') => ({
  codigo: 'ped-1',
  restaurante: { codigo: 'r1', nome: 'Cantina' },
  status,
  formaPagamento: 'PIX',
  itens: [{ nomeProduto: 'Lasanha', precoUnitario: 42, quantidade: 1, subtotal: 42 }],
  enderecoEntrega: {
    logradouro: 'Rua A',
    numero: '1',
    complemento: null,
    bairro: 'Aldeota',
    cidade: 'Fortaleza',
    uf: 'CE',
    cep: '60120020',
  },
  subtotal: 42,
  taxaEntrega: 7.9,
  total: 49.9,
  pagamento: { status: pagamento, codigoPix: CODIGO_PIX, expiraEm: VENCE_EM },
});
const APROVADO = pedido('CONFIRMADO', 'APROVADO');
const VENCIDO = pedido('CANCELADO', 'EXPIRADO');

describe('Pedido pago com PIX', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let anunciado: string[];

  beforeEach(async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([autenticacao])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    anunciado = [];
    vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce').mockImplementation(async (frase) => {
      anunciado.push(String(frase));
    });
    harness = await RouterTestingHarness.create();
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
    });
    const corpo = btoa(JSON.stringify({ email: 'ana@exemplo.com', groups: ['CLIENTE'] }));
    TestBed.inject(Sessao).iniciar({
      token: `x.${corpo.replace(/=+$/, '')}.y`,
      expiresIn: 3600,
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'clipboard');
    http.verify({ ignoreCancelled: true });
    vi.useRealTimers();
  });

  const tela = () => harness.routeNativeElement!;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ').trim();
  const estabilizar = async () => {
    await vi.advanceTimersByTimeAsync(0);
    harness.detectChanges();
  };
  const passar = async (ms: number) => {
    await vi.advanceTimersByTimeAsync(ms);
    harness.detectChanges();
  };
  const botao = (rotulo: string) =>
    [...tela().querySelectorAll('button')].find((b) => b.textContent!.trim() === rotulo);

  async function responder(corpo: object, status = 200) {
    http.expectOne(URL_PEDIDO).flush(corpo, { status, statusText: 'x' });
    await estabilizar();
  }

  async function abrir(corpo: object = pedido()) {
    await harness.navigateByUrl('/pedidos/ped-1');
    http.match('/api/v1/clientes/me').forEach((r) => r.flush({ nome: 'Ana' }));
    await responder(corpo);
  }

  it('mostra o código e a hora em que vence', async () => {
    await abrir();

    expect(texto()).toContain(CODIGO_PIX);
    expect(texto()).toContain('Vence às 12:45');
    expect(texto()).toContain('Aguardando pagamento');
  });

  it('consulta a cada 5 s até aprovar, e então para', async () => {
    await abrir();
    await passar(4999);
    http.expectNone(URL_PEDIDO);
    await passar(1);
    await responder(pedido());
    await passar(5000);
    await responder(APROVADO);

    expect(texto()).toContain('Pagamento aprovado');
    expect(texto()).not.toContain(CODIGO_PIX);
    expect(anunciado.at(-1)).toBe('Pagamento aprovado.');
    await passar(30_000);
    http.expectNone(URL_PEDIDO);
  });

  it('mostra o cancelamento do PIX vencido', async () => {
    await abrir();
    await passar(5000);
    await responder(VENCIDO);

    expect(texto()).toContain('O PIX venceu e o pedido foi cancelado.');
    expect(texto()).not.toContain(CODIGO_PIX);
    expect(anunciado.at(-1)).toBe('O PIX venceu e o pedido foi cancelado.');
    await passar(30_000);
    http.expectNone(URL_PEDIDO);
  });

  it('uma consulta que falha não tira o código da tela, e a seguinte continua', async () => {
    await abrir();
    await passar(5000);
    await responder({}, 500);

    expect(texto()).toContain(CODIGO_PIX);
    await passar(5000);
    await responder(APROVADO);
    expect(texto()).toContain('Pagamento aprovado');
  });

  const SEM_ATUALIZAR = 'Não foi possível atualizar o status. Continuamos tentando.';

  it('avisa depois de três falhas seguidas, inclusive 404, e limpa quando volta', async () => {
    await abrir();
    for (const status of [500, 404]) {
      await passar(5000);
      await responder({}, status);
    }
    expect(texto()).not.toContain(SEM_ATUALIZAR);
    await passar(5000);
    await responder({}, 500);

    expect(texto()).toContain(SEM_ATUALIZAR);
    expect(texto()).toContain(CODIGO_PIX);
    expect(anunciado).not.toContain('Pedido não encontrado.');
    await passar(5000);
    await responder(pedido());
    expect(texto()).not.toContain(SEM_ATUALIZAR);
  });

  it('uma consulta sem resposta é abandonada, e a seguinte sai', async () => {
    await abrir();
    await passar(5000);
    const presa = http.expectOne(URL_PEDIDO);
    await passar(15_000);
    expect(presa.cancelled).toBe(true);
    await passar(5000);
    await responder(APROVADO);

    expect(texto()).toContain('Pagamento aprovado');
  });

  it('para de consultar ao sair da tela', async () => {
    await abrir();
    await harness.navigateByUrl('/clientes/cadastro');
    await passar(30_000);

    http.expectNone(URL_PEDIDO);
  });

  it('copia o código, e diz quando não consegue', async () => {
    const escrever = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValue(new Error('x'));
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: escrever },
    });
    await abrir();

    botao('Copiar')!.click();
    await estabilizar();
    expect(escrever).toHaveBeenCalledWith(CODIGO_PIX);
    expect(texto()).toContain('Código copiado.');

    botao('Copiar')!.click();
    await estabilizar();
    expect(texto()).toContain('Não foi possível copiar. Selecione o código e copie.');
    // Para copiar à mão, o código precisa ser alcançável pelo teclado.
    expect(tela().querySelector('code')!.tabIndex).toBe(0);
  });

  it('o foco no "Copiar" vai para o título quando o código some', async () => {
    await abrir();
    botao('Copiar')!.focus();
    await passar(5000);
    await responder(APROVADO);

    expect(document.activeElement).toBe(tela().querySelector('h1'));
  });
});

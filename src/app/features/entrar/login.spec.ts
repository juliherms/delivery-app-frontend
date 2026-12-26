import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';

/** JWT sem assinatura válida: o frontend só lê o conteúdo. */
function token(claims: object): string {
  const bytes = new TextEncoder().encode(JSON.stringify(claims));
  const corpo = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `cabecalho.${corpo}.assinatura`;
}

const ENTREGADOR = token({ email: 'joão@exemplo.com', groups: ['ENTREGADOR'] });

describe('Login', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  const url = () => TestBed.inject(Router).url;
  const tela = () => harness.routeNativeElement!;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const aviso = () => tela().querySelector('[role=alert]')?.textContent?.trim();
  const input = (campo: string) =>
    tela().querySelector<HTMLInputElement>(`input[formcontrolname=${campo}]`)!;
  const erroDe = (campo: string) =>
    input(campo).closest('mat-form-field')!.querySelector('mat-error')?.textContent?.trim();

  async function abrir(caminho: string) {
    harness ??= await RouterTestingHarness.create();
    await harness.navigateByUrl(caminho);
    await harness.fixture.whenStable();
  }

  beforeEach(() => (harness = undefined!));

  function digitar(campo: string, valor: string) {
    input(campo).value = valor;
    input(campo).dispatchEvent(new Event('input'));
  }

  async function clicar(rotulo: string) {
    [...tela().querySelectorAll<HTMLElement>('button')]
      .find((b) => b.textContent!.trim() === rotulo)!
      .click();
    await harness.fixture.whenStable();
  }

  async function entrar(email = ' joao@exemplo.com ', senha = 'minhasenha') {
    digitar('email', email);
    digitar('senha', senha);
    await clicar('Entrar');
  }

  const requisicao = () => http.expectOne({ method: 'POST', url: '/api/v1/auth/login' });

  async function responder(status: number, corpo: object | null) {
    requisicao().flush(corpo, { status, statusText: 'x' });
    await harness.fixture.whenStable();
  }

  async function entrarComo(jwt = ENTREGADOR, expiresIn = 3600) {
    await abrir('/entrar');
    await entrar();
    await responder(200, { token: jwt, expiresIn });
  }

  it('envia email e senha e leva à página inicial com o email e o perfil', async () => {
    await abrir('/entrar');
    await entrar();
    const pedido = requisicao();

    expect(pedido.request.body).toStrictEqual({ email: 'joao@exemplo.com', senha: 'minhasenha' });
    pedido.flush({ token: ENTREGADOR, expiresIn: 3600 });
    await harness.fixture.whenStable();

    expect(url()).toBe('/inicio');
    expect(texto()).toContain('joão@exemplo.com');
    expect(texto()).toContain('Entregador');
  });

  it.each([
    ['CLIENTE', 'Cliente'],
    ['RESTAURANTE', 'Restaurante'],
    ['ADMIN', 'Admin'],
  ])('mostra o perfil %s como %s', async (grupo, rotulo) => {
    await entrarComo(token({ email: 'a@b.com', groups: [grupo] }));

    expect(tela().querySelector('dd:last-of-type')!.textContent!.trim()).toBe(rotulo);
  });

  it('envia a senha como digitada, sem exigir tamanho', async () => {
    await abrir('/entrar');
    await entrar('a@b.com', ' ab ');

    const pedido = requisicao();
    expect(pedido.request.body.senha).toBe(' ab ');
    pedido.flush(null, { status: 401, statusText: 'x' });
  });

  it('não envia vazio nem com email inválido, e foca o primeiro erro', async () => {
    await abrir('/entrar');
    await clicar('Entrar');

    expect(erroDe('email')).toBe('Campo obrigatório.');
    expect(erroDe('senha')).toBe('Campo obrigatório.');
    expect(document.activeElement).toBe(input('email'));

    await entrar('joao@', 'x');
    expect(erroDe('email')).toBe('Informe um email válido.');
    http.expectNone('/api/v1/auth/login');
  });

  it.each([
    [401, 'Email ou senha inválidos.'],
    [400, 'Não foi possível entrar. Tente novamente.'],
    [500, 'Não foi possível entrar. Tente novamente.'],
  ])('resposta %i mostra o aviso e mantém o que foi digitado', async (status, mensagem) => {
    await abrir('/entrar');
    await entrar('a@b.com', 'errada123');
    await responder(status, { detail: 'Credenciais inválidas.' });

    expect(aviso()).toBe(mensagem);
    expect(input('email').value).toBe('a@b.com');
    expect(input('senha').value).toBe('errada123');
    expect(url()).toBe('/entrar');
  });

  it('não duplica o envio e apaga o aviso no envio seguinte', async () => {
    await abrir('/entrar');
    await entrar();
    await clicar('Entrar');
    await responder(401, null);

    await clicar('Entrar');
    expect(aviso()).toBeUndefined();
    await responder(401, null);
  });

  it('avisa que o acesso de cliente ainda não está disponível, sem criar sessão', async () => {
    await abrir('/entrar');
    await entrar();
    await responder(200, { desafio: 'd1', expiraEm: '2026-01-01T00:00:00Z' });

    expect(aviso()).toBe('O acesso de clientes ainda não está disponível.');
    expect(sessionStorage.length).toBe(0);
  });

  it('trata um token ilegível como falha', async () => {
    await entrarComo('nao-e-um-jwt');

    expect(url()).toBe('/entrar');
    expect(aviso()).toBe('Não foi possível entrar. Tente novamente.');
    expect(sessionStorage.length).toBe(0);
  });

  it('mantém a sessão: /entrar leva à página inicial', async () => {
    await entrarComo();
    await abrir('/restaurantes/cadastro');
    await abrir('/entrar');

    expect(url()).toBe('/inicio');
  });

  it.each(['/inicio', '/nao-existe', '/'])('sem sessão, %s leva a /entrar', async (caminho) => {
    await abrir(caminho);

    expect(url()).toBe('/entrar');
    expect(texto()).not.toContain('Sua sessão expirou.');
  });

  it('Sair apaga a sessão e volta para /entrar', async () => {
    await entrarComo();
    await clicar('Sair');

    expect(url()).toBe('/entrar');
    expect(sessionStorage.length).toBe(0);
    await abrir('/inicio');
    expect(url()).toBe('/entrar');
  });

  it('quando a sessão vence na página inicial, volta com o aviso', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await entrarComo(ENTREGADOR, 3600);

    await vi.advanceTimersByTimeAsync(3_599_000);
    expect(url()).toBe('/inicio');
    await vi.advanceTimersByTimeAsync(2_000);
    await harness.fixture.whenStable();

    expect(url()).toBe('/entrar');
    expect(texto()).toContain('Sua sessão expirou.');
    expect(sessionStorage.length).toBe(0);
  });

  it('ao abrir com a sessão vencida, avisa que expirou', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await entrarComo(ENTREGADOR, 3600);
    await abrir('/restaurantes/cadastro');
    vi.setSystemTime(Date.now() + 2 * 3_600_000);
    await abrir('/inicio');

    expect(url()).toBe('/entrar');
    expect(texto()).toContain('Sua sessão expirou.');
  });

  it.each([
    'lixo',
    '{}',
    'null',
    JSON.stringify({ token: 'a.b.c', venceEm: 9e15 }),
    JSON.stringify({ token: token({ email: 'a@b.com', groups: ['OUTRO'] }), venceEm: 9e15 }),
  ])('valor adulterado no armazenamento (%s) conta como sem sessão', async (valor) => {
    await entrarComo();
    sessionStorage.setItem(sessionStorage.key(0)!, valor);
    await abrir('/restaurantes/cadastro');
    await abrir('/inicio');

    expect(url()).toBe('/entrar');
  });

  it('sair da tela durante o envio cancela a tentativa', async () => {
    await abrir('/entrar');
    await entrar();
    const pedido = requisicao();
    await abrir('/restaurantes/cadastro');

    expect(pedido.cancelled).toBe(true);
    expect(url()).toBe('/restaurantes/cadastro');
  });

  it('falha ao abrir a página inicial mostra o aviso e libera o botão', async () => {
    await abrir('/entrar');
    await entrar();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockRejectedValue(new Error());
    await responder(200, { token: ENTREGADOR, expiresIn: 3600 });

    await vi.waitFor(() => expect(aviso()).toBe('Não foi possível entrar. Tente novamente.'));
    await clicar('Entrar');
    await responder(401, null);
    navegar.mockRestore();
  });

  it('confere o vencimento quando a aba volta a ficar visível', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await entrarComo();
    // Computador suspenso: o relógio anda, mas o temporizador não dispara.
    vi.setSystemTime(Date.now() + 2 * 3_600_000);
    document.dispatchEvent(new Event('visibilitychange'));
    await harness.fixture.whenStable();

    expect(url()).toBe('/entrar');
    expect(texto()).toContain('Sua sessão expirou.');
  });

  it('um novo envio apaga o aviso de sessão expirada', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await entrarComo();
    await vi.advanceTimersByTimeAsync(3_601_000);
    await harness.fixture.whenStable();
    await entrar();

    expect(texto()).not.toContain('Sua sessão expirou.');
    await responder(401, null);
  });
});

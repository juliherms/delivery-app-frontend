import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Sessao } from '../../core/auth/sessao';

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

  it('leva o Admin para a área dele', async () => {
    await entrarComo(token({ email: 'a@b.com', groups: ['ADMIN'] }));

    expect(url()).toBe('/admin/restaurantes');
    // Os pedidos da tela são assunto do teste dela.
    http.match((r) => r.url === '/api/v1/admin/restaurantes');
  });

  it('leva o restaurante para a área dele', async () => {
    await entrarComo(token({ email: 'a@b.com', groups: ['RESTAURANTE'] }));

    expect(url()).toBe('/meu-restaurante');
    http.expectOne('/api/v1/restaurantes/me').flush(null, { status: 500, statusText: 'x' });
    // As contagens da tela são assunto do teste dela.
    http.match((r) => r.url.startsWith('/api/v1/restaurantes/me/'));
  });

  it('envia a senha como digitada, sem exigir tamanho', async () => {
    await abrir('/entrar');
    await entrar('a@b.com', ' ab ');

    const pedido = requisicao();
    expect(pedido.request.body.senha).toBe(' ab ');
    pedido.flush(null, { status: 401, statusText: 'x' });
  });

  it('mostra o painel da marca, com a chamada e as formas de pagamento', async () => {
    await abrir('/entrar');

    expect(tela().querySelector('h1')!.textContent!.trim()).toBe('Que bom te ver!');
    expect(texto()).toContain('Entre na sua conta para continuar.');
    expect(texto()).toContain('Bateu aquela fominha?');
    expect(tela().querySelector('img')!.alt).toBe(
      'Hambúrguer artesanal com queijo, salada e batatas fritas',
    );
    const pagamentos = tela().querySelectorAll('ul[aria-label="Formas de pagamento"] li');
    expect([...pagamentos].map((li) => li.textContent!.trim())).toEqual([
      'Dinheiro',
      'Pix',
      'Cartão',
    ]);
    expect(texto()).not.toContain('Clientes, restaurantes, entregadores e Admin');
    expect(texto()).not.toContain('Esqueci');
  });

  it('oferece os três cadastros, o de cliente primeiro', async () => {
    await abrir('/entrar');

    const links = [...tela().querySelectorAll('nav a')].map((l) => [
      l.textContent!.trim(),
      l.getAttribute('href'),
    ]);
    expect(links).toEqual([
      ['Criar conta', '/clientes/cadastro'],
      ['Cadastrar restaurante', '/restaurantes/cadastro'],
      ['Ser entregador', '/entregadores/cadastro'],
    ]);
    expect(texto()).toContain('Ainda não tem conta?');
    expect(texto()).toContain('Seja parceiro');
  });

  it('dá nome aos campos pelos rótulos acima deles', async () => {
    await abrir('/entrar');

    expect(input('email').labels![0].textContent!.trim()).toBe('E-mail');
    expect(input('senha').labels![0].textContent!.trim()).toBe('Senha');
    expect(input('email').placeholder).toBe('seu@email.com');
    expect(input('senha').placeholder).toBe('Digite sua senha');
  });

  describe('botão da senha', () => {
    const olho = () => tela().querySelector<HTMLButtonElement>('button[aria-controls=senha]')!;

    async function alternar() {
      olho().click();
      await harness.fixture.whenStable();
    }

    it('mostra e esconde, devolvendo o foco e o cursor à senha, sem enviar', async () => {
      await abrir('/entrar');
      digitar('senha', 'minhasenha');
      input('senha').setSelectionRange(2, 5);
      expect(olho().getAttribute('aria-label')).toBe('Mostrar senha');
      expect(olho().type).toBe('button');

      await alternar();
      expect(input('senha').type).toBe('text');
      expect(olho().getAttribute('aria-label')).toBe('Ocultar senha');
      expect(document.activeElement).toBe(input('senha'));
      expect([input('senha').selectionStart, input('senha').selectionEnd]).toEqual([2, 5]);

      await alternar();
      expect(input('senha').type).toBe('password');
      http.expectNone('/api/v1/auth/login');
    });

    it('o clique não tira o foco do campo vazio, para não acusar erro', async () => {
      await abrir('/entrar');
      const clique = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
      olho().dispatchEvent(clique);

      expect(clique.defaultPrevented).toBe(true);
    });

    it('ao enviar, a senha volta a ficar oculta, sem ser apagada', async () => {
      await abrir('/entrar');
      await alternar();
      await entrar('a@b.com', 'errada123');

      expect(input('senha').type).toBe('password');
      await responder(401, null);
      expect(input('senha').value).toBe('errada123');
    });
  });

  it('marca os campos como obrigatórios, sem asterisco', async () => {
    await abrir('/entrar');

    expect(input('email').required).toBe(true);
    expect(input('senha').required).toBe(true);
    expect(tela().querySelector('.mat-mdc-form-field-required-marker')).toBeNull();
  });

  it('com só a senha vazia, o foco vai para ela', async () => {
    await abrir('/entrar');
    await entrar('a@b.com', '');

    expect(document.activeElement).toBe(input('senha'));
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

  it('sem sessão, /inicio leva a /entrar', async () => {
    await abrir('/inicio');

    expect(url()).toBe('/entrar');
    expect(texto()).not.toContain('Sua sessão expirou.');
  });

  it('anuncia ao leitor de tela que a sessão expirou, sem deixar o texto repetido', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const regiao = () => document.querySelector('.cdk-live-announcer-element')?.textContent;
    TestBed.inject(Sessao).expirar();
    await abrir('/entrar');
    await vi.advanceTimersByTimeAsync(200);

    expect(regiao()).toBe('Sua sessão expirou.');
    await vi.advanceTimersByTimeAsync(1500);
    expect(regiao()).toBe('');
    expect(texto()).toContain('Sua sessão expirou.');
  });

  it('sem sessão expirada, não anuncia nada ao abrir', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await abrir('/entrar');
    await vi.advanceTimersByTimeAsync(200);

    expect(document.querySelector('.cdk-live-announcer-element')?.textContent ?? '').toBe('');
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
    const navegar = vi
      .spyOn(TestBed.inject(Router), 'navigateByUrl')
      .mockRejectedValue(new Error());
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

  describe('código de acesso do cliente', () => {
    const CLIENTE = token({ email: 'joao@exemplo.com', groups: ['CLIENTE'] });
    const desafio = (valor: string) => ({ desafio: valor, expiraEm: '2030-01-01T00:00:00Z' });
    const status = () => tela().querySelector('[role=status]')?.textContent?.trim() || undefined;
    const botao = (rotulo: string) =>
      [...tela().querySelectorAll<HTMLButtonElement>('button')].find((b) =>
        b.textContent!.trim().startsWith(rotulo),
      )!;
    const reenviar = () => botao('Reenviar código');
    const desabilitado = () => reenviar().getAttribute('aria-disabled') === 'true';
    const verificacao = () => http.expectOne({ method: 'POST', url: '/api/v1/auth/mfa/verificar' });
    const reenvio = () => http.expectOne({ method: 'POST', url: '/api/v1/auth/mfa/reenviar' });

    async function flush(
      pedido: ReturnType<typeof verificacao>,
      codigoHttp: number,
      corpo: object | null = null,
    ) {
      pedido.flush(corpo, { status: codigoHttp, statusText: 'x' });
      await harness.fixture.whenStable();
    }

    async function passar(segundos: number) {
      await vi.advanceTimersByTimeAsync(segundos * 1000);
      await harness.fixture.whenStable();
    }

    async function abrirEtapa() {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      await abrir('/entrar');
      await entrar();
      await responder(200, desafio('d1'));
    }

    async function confirmar(codigo: string) {
      digitar('codigo', codigo);
      await clicar('Confirmar');
    }

    async function pedirOutro() {
      reenviar().click();
      await harness.fixture.whenStable();
    }

    it('descreve o campo do código com o email de destino, para o leitor de tela', async () => {
      await abrirEtapa();

      const ids = input('codigo').getAttribute('aria-describedby')!.split(' ');
      const descricao = ids.map((id) => tela().querySelector(`#${id}`)?.textContent).join(' ');
      expect(descricao).toContain('para joao@exemplo.com.');
    });

    it('a região do aviso de reenvio já existe antes dele, para ser anunciado', async () => {
      await abrirEtapa();
      const regiao = tela().querySelector('[role=status]')!;
      expect(regiao.textContent).toBe('');

      await passar(60);
      await pedirOutro();
      await flush(reenvio(), 200, desafio('d2'));

      expect(tela().querySelector('[role=status]')).toBe(regiao);
      expect(regiao.textContent!.trim()).toBe('Enviamos um novo código.');
    });

    it('Voltar leva o foco à senha', async () => {
      await abrirEtapa();
      await clicar('Voltar');

      expect(document.activeElement).toBe(input('senha'));
    });

    it('Voltar oculta a senha mostrada durante o envio', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      await abrir('/entrar');
      await entrar();
      await clicarNoOlho();
      await responder(200, desafio('d1'));
      await clicar('Voltar');

      expect(input('senha').type).toBe('password');
    });

    async function clicarNoOlho() {
      tela().querySelector<HTMLButtonElement>('button[aria-controls=senha]')!.click();
      await harness.fixture.whenStable();
    }

    it('pede o código enviado ao email, sem criar sessão', async () => {
      await abrirEtapa();

      expect(texto()).toContain('Enviamos um código de 6 dígitos para joao@exemplo.com.');
      expect(input('codigo').getAttribute('inputmode')).toBe('numeric');
      expect(input('codigo').getAttribute('autocomplete')).toBe('one-time-code');
      expect(document.activeElement).toBe(input('codigo'));
      expect(input('senha')).toBeNull();
      expect(tela().querySelector('h1')!.textContent!.trim()).toBe('Que bom te ver!');
      expect(texto()).not.toContain('Entre na sua conta para continuar.');
      expect(texto()).not.toContain('Seja parceiro');
      expect(tela().querySelector('nav')).toBeNull();
      expect(sessionStorage.length).toBe(0);
      expect(localStorage.length).toBe(0);
    });

    it('com o código certo, cria a sessão e abre a lista de restaurantes', async () => {
      await abrirEtapa();
      await confirmar('123456');
      const pedido = verificacao();
      expect(pedido.request.body).toStrictEqual({ desafio: 'd1', codigo: '123456' });
      await flush(pedido, 200, { token: CLIENTE, expiresIn: 3600 });

      expect(url()).toBe('/');
      http.expectOne((r) => r.url === '/api/v1/restaurantes').flush({ content: [] });
      http.expectOne('/api/v1/clientes/me').flush({ nome: 'Ana Souza' });
      await harness.fixture.whenStable();
      expect(harness.routeNativeElement!.querySelector('header')!.textContent).toContain(
        'Minha conta',
      );
    });

    it('com código errado, avisa, continua na etapa e volta o foco ao campo', async () => {
      await abrirEtapa();
      await confirmar('000000');
      botao('Confirmar').focus();
      await flush(verificacao(), 401);

      expect(aviso()).toBe('Código inválido ou expirado.');
      expect(document.activeElement).toBe(input('codigo'));
      expect(url()).toBe('/entrar');

      await clicar('Confirmar');
      expect(aviso()).toBeUndefined();
      await flush(verificacao(), 401);
    });

    it.each(['', '12345'])('não envia o código "%s"', async (codigo) => {
      await abrirEtapa();
      await confirmar(codigo);

      expect(erroDe('codigo')).toBe('Informe os 6 dígitos do código.');
      http.expectNone('/api/v1/auth/mfa/verificar');
    });

    it.each([
      ['123 456', '123456'],
      ['12a-3', '123'],
      ['1234567', '123456'],
    ])('deixa só os dígitos de "%s"', async (colado, esperado) => {
      await abrirEtapa();
      digitar('codigo', colado);

      expect(input('codigo').value).toBe(esperado);
    });

    it.each([400, 500])('resposta %i na confirmação mostra falha geral', async (codigoHttp) => {
      await abrirEtapa();
      await confirmar('123456');
      await flush(verificacao(), codigoHttp);

      expect(aviso()).toBe('Não foi possível entrar. Tente novamente.');
      expect(input('codigo').value).toBe('123456');
    });

    it('trata um token ilegível na confirmação como falha', async () => {
      await abrirEtapa();
      await confirmar('123456');
      await flush(verificacao(), 200, { token: 'lixo', expiresIn: 3600 });

      expect(url()).toBe('/entrar');
      expect(aviso()).toBe('Não foi possível entrar. Tente novamente.');
    });

    it('não duplica a confirmação nem reenvia enquanto ela não responde', async () => {
      await abrirEtapa();
      await passar(60);
      await confirmar('123456');
      await clicar('Confirmar');
      await pedirOutro();

      http.expectNone('/api/v1/auth/mfa/reenviar');
      await flush(verificacao(), 401);
    });

    it('só libera o reenvio após 60 segundos, com a contagem no rótulo', async () => {
      await abrirEtapa();

      expect(reenviar().textContent!.trim()).toBe('Reenviar código (60 s)');
      expect(reenviar().getAttribute('aria-label')).toBe('Reenviar código');
      expect(desabilitado()).toBe(true);
      await passar(18);
      expect(reenviar().textContent!.trim()).toBe('Reenviar código (42 s)');
      await pedirOutro();
      http.expectNone('/api/v1/auth/mfa/reenviar');

      await passar(41);
      expect(desabilitado()).toBe(true);
      await passar(1);
      expect(desabilitado()).toBe(false);
      expect(reenviar().textContent!.trim()).toBe('Reenviar código');
    });

    it('libera o reenvio depois de o computador dormir', async () => {
      await abrirEtapa();
      vi.setSystemTime(Date.now() + 3_600_000);
      await passar(1);

      expect(desabilitado()).toBe(false);
    });

    it('reenvia: avisa, limpa o campo, passa a usar o novo desafio e recomeça a contagem', async () => {
      await abrirEtapa();
      await passar(60);
      // Um envio anterior não pode deixar o campo limpo marcado como erro.
      await confirmar('111111');
      await flush(verificacao(), 401);
      await pedirOutro();
      const pedido = reenvio();
      expect(pedido.request.body).toStrictEqual({ desafio: 'd1' });
      await flush(pedido, 200, desafio('d2'));

      expect(status()).toBe('Enviamos um novo código.');
      expect(input('codigo').value).toBe('');
      expect(erroDe('codigo')).toBeUndefined();
      expect(aviso()).toBeUndefined();
      expect(document.activeElement).toBe(input('codigo'));
      expect(reenviar().textContent!.trim()).toBe('Reenviar código (60 s)');

      await confirmar('222222');
      expect(status()).toBeUndefined();
      const confirmacao = verificacao();
      expect(confirmacao.request.body).toStrictEqual({ desafio: 'd2', codigo: '222222' });
      await flush(confirmacao, 401);
    });

    it('no 429, pede para aguardar e recomeça a contagem', async () => {
      await abrirEtapa();
      await passar(60);
      await pedirOutro();
      await flush(reenvio(), 429);

      expect(aviso()).toBe('Aguarde um pouco para pedir um novo código.');
      expect(reenviar().textContent!.trim()).toBe('Reenviar código (60 s)');
    });

    it.each([503, 500])(
      'no %i do reenvio, mantém o código anterior e deixa tentar',
      async (codigoHttp) => {
        await abrirEtapa();
        await passar(60);
        digitar('codigo', '111111');
        await pedirOutro();
        await flush(reenvio(), codigoHttp);

        expect(aviso()).toBe(
          'Não foi possível enviar o código de acesso. Tente novamente em instantes.',
        );
        expect(input('codigo').value).toBe('111111');
        expect(desabilitado()).toBe(false);
        await clicar('Confirmar');
        const confirmacao = verificacao();
        expect(confirmacao.request.body.desafio).toBe('d1');
        await flush(confirmacao, 401);
      },
    );

    it('pedir outro código não marca o campo vazio como erro', async () => {
      await abrirEtapa();
      await passar(60);
      // No navegador, clicar no botão tira o foco do campo.
      input('codigo').dispatchEvent(new Event('blur'));
      await pedirOutro();
      await flush(reenvio(), 503);

      expect(erroDe('codigo')).toBeUndefined();
    });

    it('o clique no reenvio não tira o foco do campo, mesmo durante a contagem', async () => {
      await abrirEtapa();
      // É o mousedown que move o foco no navegador; cancelado, o campo não é marcado como erro.
      const aperto = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
      reenviar().dispatchEvent(aperto);

      expect(aperto.defaultPrevented).toBe(true);
    });

    it('se o relógio voltar, a contagem não passa de 60 segundos', async () => {
      await abrirEtapa();
      vi.setSystemTime(Date.now() - 3_600_000);
      await passar(1);

      expect(reenviar().textContent!.trim()).toBe('Reenviar código (60 s)');
      await passar(60);
      expect(desabilitado()).toBe(false);
    });

    it('se a página inicial não abrir, confirmar de novo não gasta outro código', async () => {
      await abrirEtapa();
      const navegar = vi
        .spyOn(TestBed.inject(Router), 'navigateByUrl')
        .mockRejectedValueOnce(new Error());
      await confirmar('123456');
      await flush(verificacao(), 200, { token: CLIENTE, expiresIn: 3600 });
      await vi.waitFor(() => expect(aviso()).toBe('Não foi possível entrar. Tente novamente.'));
      await clicar('Confirmar');

      http.expectNone('/api/v1/auth/mfa/verificar');
      expect(url()).toBe('/');
      http.expectOne((r) => r.url === '/api/v1/restaurantes').flush({ content: [] });
      http.expectOne('/api/v1/clientes/me').flush({ nome: 'Ana Souza' });
      await harness.fixture.whenStable();
      expect(harness.routeNativeElement!.querySelector('header')!.textContent).toContain(
        'Minha conta',
      );
      navegar.mockRestore();
    });

    it('Voltar desiste do reenvio em andamento', async () => {
      await abrirEtapa();
      await passar(60);
      await pedirOutro();
      const pedido = reenvio();
      await clicar('Voltar');

      expect(pedido.cancelled).toBe(true);
    });

    it('no 401 do reenvio, volta para email e senha com o aviso', async () => {
      await abrirEtapa();
      await passar(60);
      await pedirOutro();
      await flush(reenvio(), 401);

      expect(aviso()).toBe('Não foi possível reenviar o código. Entre novamente.');
      expect(input('codigo')).toBeNull();
      expect(input('email').value.trim()).toBe('joao@exemplo.com');
      expect(input('senha').value).toBe('');
      expect(erroDe('senha')).toBeUndefined();
      expect(document.activeElement).toBe(input('senha'));
    });

    it('Voltar mantém o email, limpa a senha e desiste da confirmação em andamento', async () => {
      await abrirEtapa();
      await confirmar('123456');
      const pedido = verificacao();
      await clicar('Voltar');

      expect(pedido.cancelled).toBe(true);
      expect(input('email').value.trim()).toBe('joao@exemplo.com');
      expect(input('senha').value).toBe('');
      expect(erroDe('senha')).toBeUndefined();
      expect(aviso()).toBeUndefined();

      await entrar('joao@exemplo.com', 'minhasenha');
      await responder(200, desafio('d9'));
      expect(input('codigo').value).toBe('');
    });

    it('no 503 do primeiro passo, avisa sobre o envio do código e mantém o digitado', async () => {
      await abrir('/entrar');
      await entrar('a@b.com', 'minhasenha');
      await responder(503, null);

      expect(aviso()).toBe(
        'Não foi possível enviar o código de acesso. Tente novamente em instantes.',
      );
      expect(input('email').value).toBe('a@b.com');
      expect(input('senha').value).toBe('minhasenha');
    });
  });
});

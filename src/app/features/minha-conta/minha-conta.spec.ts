import { HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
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

const DADOS = {
  codigo: 'c1',
  nome: 'Ana Souza',
  email: 'ana@exemplo.com',
  cpf: '12345678900',
  telefone: '85998765432',
  enderecos: [
    {
      logradouro: 'Rua Silva Paulet',
      numero: '1200',
      complemento: 'Apto 302' as string | null,
      bairro: 'Aldeota',
      cidade: 'Fortaleza',
      uf: 'CE',
      cep: '60160230',
    },
  ],
};

describe('Minha conta', () => {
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
  const input = (rotulo: string) =>
    [...tela().querySelectorAll('mat-label')]
      .find((l) => l.textContent!.trim() === rotulo)!
      .closest('mat-form-field')!
      .querySelector('input')!;
  const botao = (nome: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent!.includes(nome),
    )!;

  async function ir(caminho: string) {
    await harness.navigateByUrl(caminho);
    await estabilizar();
  }

  async function entrarComo(jwt = CLIENTE, caminho = '/minha-conta') {
    TestBed.inject(Sessao).iniciar({ token: jwt, expiresIn: 3600 });
    await ir(caminho);
  }

  const pedido = () => http.expectOne({ method: 'GET', url: '/api/v1/clientes/me' });

  async function responder(corpo: object | null = DADOS, status = 200) {
    pedido().flush(corpo, { status, statusText: 'x' });
    await estabilizar();
  }

  it('busca os dados com o token da sessão', async () => {
    await entrarComo();

    const req = pedido();
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${CLIENTE}`);
    expect(texto()).toContain('Carregando seus dados…');
    req.flush(DADOS);
  });

  it.each(['/api/v1/auth/login', '/api/v1/clientes', '/api/v1/restaurantes', '/api/v1/x/mesas'])(
    'não manda o token para %s',
    async (caminho) => {
      TestBed.inject(Sessao).iniciar({ token: CLIENTE, expiresIn: 3600 });
      TestBed.inject(HttpClient).post(caminho, {}).subscribe();

      const req = http.expectOne(caminho);
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush({});
    },
  );

  it('mostra os dados, com email e CPF somente para leitura', async () => {
    await entrarComo();
    await responder();

    expect(input('Nome completo').value).toBe('Ana Souza');
    expect(input('Telefone').value).toBe('(85) 99876-5432');
    expect(input('Email').value).toBe('ana@exemplo.com');
    expect(input('CPF').value).toBe('***.456.789-**');
    for (const rotulo of ['Email', 'CPF']) expect(input(rotulo).readOnly, rotulo).toBe(true);
    for (const rotulo of ['Nome completo', 'Telefone']) {
      expect(input(rotulo).readOnly, rotulo).toBe(false);
    }
    expect(texto()).toContain('Não pode ser alterado.');
  });

  it('mostra o endereço de entrega', async () => {
    await entrarComo();
    await responder();

    expect(texto()).toContain('Rua Silva Paulet, 1200, Apto 302');
    expect(texto()).toContain('Aldeota · Fortaleza/CE · 60160-230');
    expect(texto()).toContain(
      'Para entregar em outro lugar, informe o endereço na hora de finalizar o pedido.',
    );
  });

  it('sem complemento, a primeira linha termina no número', async () => {
    await entrarComo();
    await responder({ ...DADOS, enderecos: [{ ...DADOS.enderecos[0], complemento: null }] });

    expect(tela().querySelector('.rua')!.textContent!.trim()).toBe('Rua Silva Paulet, 1200');
    expect(texto()).not.toContain('null');
  });

  it.each([
    ['8532221234', '(85) 3222-1234'],
    ['+55 85 99876-5432', '+55 85 99876-5432'],
    ['ramal 12', 'ramal 12'],
    ['+1 555 123 4567', '+1 555 123 4567'],
    ['1-555-123-4567', '1-555-123-4567'],
    ['555-123-4567', '555-123-4567'],
    ['1 (555) 123-4567', '1 (555) 123-4567'],
    ['(85)99876-5432', '(85) 99876-5432'],
  ])('mostra o telefone "%s" como "%s"', async (guardado, esperado) => {
    await entrarComo();
    await responder({ ...DADOS, telefone: guardado });

    expect(input('Telefone').value).toBe(esperado);
  });

  it('tem no cabeçalho os links, Minha conta como atual, e o nome do cliente', async () => {
    await entrarComo();
    expect(tela().querySelector('header')!.textContent).toContain('ana@exemplo.com');
    await responder();

    const links = [...tela().querySelectorAll('header a')];
    expect(links.map((l) => l.textContent!.trim())).toEqual([
      'Restaurantes',
      'Meus pedidos',
      'Minha conta',
    ]);
    expect(links.map((l) => l.getAttribute('aria-current'))).toEqual([null, null, 'page']);
    expect(tela().querySelector('.inicial')!.textContent!.trim()).toBe('A');
  });

  it('sai pelo menu do nome', async () => {
    await entrarComo();
    await responder();
    botao('Ana Souza').click();
    await estabilizar();
    botao('Sair').click();
    await estabilizar();

    expect(url()).toBe('/entrar');
    expect(sessionStorage.length).toBe(0);
  });

  it('numa falha, avisa e tenta de novo', async () => {
    await entrarComo();
    await responder(null, 500);

    expect(tela().querySelector('[role=alert]')!.textContent).toContain(
      'Não foi possível carregar seus dados.',
    );
    botao('Tentar novamente').click();
    await estabilizar();
    await responder();

    expect(tela().querySelector('[role=alert]')).toBeNull();
    expect(input('Nome completo').value).toBe('Ana Souza');
  });

  it('com 401, encerra a sessão e avisa que expirou', async () => {
    await entrarComo();
    await responder(null, 401);

    expect(url()).toBe('/entrar');
    expect(sessionStorage.length).toBe(0);
    expect(texto()).toContain('Sua sessão expirou.');
  });

  it('com 401, não mostra a falha de carregamento enquanto vai para o login', async () => {
    await entrarComo();
    pedido().flush(null, { status: 401, statusText: 'x' });
    harness.fixture.detectChanges();

    expect(texto()).not.toContain('Não foi possível carregar seus dados.');
    await estabilizar();
  });

  it('a inicial é maiúscula', async () => {
    await entrarComo();
    await responder({ ...DADOS, nome: 'bia Lima' });

    expect(tela().querySelector('.inicial')!.textContent!.trim()).toBe('B');
  });

  it('anuncia o carregamento ao leitor de tela, sem deixar o texto na página', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const regiao = () => document.querySelector('.cdk-live-announcer-element')!.textContent;
    await entrarComo();
    await vi.advanceTimersByTimeAsync(200);
    expect(regiao()).toBe('Carregando seus dados…');

    await responder();
    await vi.advanceTimersByTimeAsync(1500);
    expect(regiao()).toBe('');
  });

  it('depois de tentar de novo com sucesso, o foco vai para o título', async () => {
    await entrarComo();
    await responder(null, 500);
    botao('Tentar novamente').click();
    await estabilizar();
    await responder();

    expect(document.activeElement).toBe(tela().querySelector('h1'));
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
      (e) => tela().querySelector(`#${e.getAttribute('aria-labelledby')}`)!.textContent,
    );
    expect(nomes).toEqual(['Dados pessoais', 'Endereço de entrega']);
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

  it('o cliente em /minha-conta fica nela', async () => {
    await entrarComo();

    expect(url()).toBe('/minha-conta');
    await responder();
  });

  it.each(['/inicio', '/entrar'])('o cliente em %s vai para a lista', async (c) => {
    await entrarComo(CLIENTE, c);

    expect(url()).toBe('/');
    // Os pedidos da lista não interessam aqui.
    http.match(() => true);
  });

  it('outro perfil vai para a página inicial, sem buscar dados de cliente', async () => {
    await entrarComo(token('ENTREGADOR'));

    expect(url()).toBe('/inicio');
  });

  it('sem sessão, vai para o login', async () => {
    await ir('/minha-conta');

    expect(url()).toBe('/entrar');
  });

  describe('ao alterar os dados', () => {
    beforeEach(async () => {
      await entrarComo();
      await responder();
    });

    const envio = () => http.expectOne({ method: 'PUT', url: '/api/v1/clientes/me' });

    async function digitar(rotulo: string, valor: string) {
      input(rotulo).value = valor;
      input(rotulo).dispatchEvent(new Event('input'));
      await estabilizar();
    }

    async function clicar(nome: string) {
      botao(nome).click();
      await estabilizar();
    }

    async function concluir(corpo: object, status = 200) {
      envio().flush(corpo, { status, statusText: 'x' });
      await estabilizar();
    }

    const aviso = () => document.querySelector('mat-snack-bar-container')?.textContent ?? '';

    it('envia só o nome e o telefone, e mostra o que foi salvo', async () => {
      await digitar('Nome completo', '  Bia Lima  ');
      await digitar('Telefone', '8532221234');
      await clicar('Salvar alterações');

      const req = envio();
      expect(req.request.body).toEqual({ nome: 'Bia Lima', telefone: '(85) 3222-1234' });
      expect(req.request.headers.get('Authorization')).toBe(`Bearer ${CLIENTE}`);
      req.flush({ ...DADOS, nome: 'Bia Lima', telefone: '(85) 3222-1234' });
      await estabilizar();

      expect(input('Nome completo').value).toBe('Bia Lima');
      expect(input('Telefone').value).toBe('(85) 3222-1234');
      expect(tela().querySelector('header .nome')!.textContent).toBe('Bia Lima');
      expect(aviso()).toContain('Dados atualizados.');
      expect(aviso()).toContain('OK');
    });

    it.each([
      ['Telefone', '99876-5432', 'Informe o telefone com DDD.'],
      ['Nome completo', '   ', 'Campo obrigatório.'],
    ])('não envia %s inválido', async (rotulo, valor, mensagem) => {
      await digitar(rotulo, valor);
      await clicar('Salvar alterações');

      expect(texto()).toContain(mensagem);
      expect(document.activeElement).toBe(input(rotulo));
    });

    it('um telefone guardado fora do formato pede correção ao salvar', async () => {
      await clicar('Salvar alterações');
      await concluir({ ...DADOS, telefone: '+1 555 123 4567' });
      await clicar('Descartar');
      await clicar('Salvar alterações');
      await clicar('Descartar');
      expect(texto()).not.toContain('Informe o telefone com DDD.');
      await clicar('Salvar alterações');

      expect(input('Telefone').value).toBe('+1 555 123 4567');
      expect(texto()).toContain('Informe o telefone com DDD.');
    });

    it('descarta o digitado e os erros, voltando ao último valor salvo', async () => {
      await digitar('Nome completo', 'Bia Lima');
      await clicar('Salvar alterações');
      await concluir({ ...DADOS, nome: 'Bia Lima' });
      await digitar('Nome completo', 'Caio');
      await digitar('Telefone', '1');
      await clicar('Salvar alterações');

      await clicar('Descartar');

      expect(input('Nome completo').value).toBe('Bia Lima');
      expect(input('Telefone').value).toBe('(85) 99876-5432');
      expect(texto()).not.toContain('Informe o telefone com DDD.');
    });

    it('numa falha, avisa e mantém o digitado', async () => {
      await digitar('Nome completo', 'Bia Lima');
      await clicar('Salvar alterações');
      await concluir({}, 500);

      expect(tela().querySelector('[role=alert]')!.textContent).toContain(
        'Não foi possível salvar. Tente novamente.',
      );
      expect(input('Nome completo').value).toBe('Bia Lima');
      expect(tela().querySelector('header .nome')!.textContent).toBe('Ana Souza');

      await clicar('Salvar alterações');
      expect(tela().querySelector('[role=alert]')).toBeNull();
      await concluir({ ...DADOS, nome: 'Bia Lima' });
    });

    it('mostra no campo o erro que a API devolve', async () => {
      await clicar('Salvar alterações');
      await concluir({ errors: [{ campo: 'telefone', mensagem: 'Telefone recusado.' }] }, 400);

      expect(texto()).toContain('Telefone recusado.');
      expect(texto()).not.toContain('Não foi possível salvar.');
      expect(document.activeElement).toBe(input('Telefone'));
    });

    it('com 401, encerra a sessão sem avisar falha ao salvar', async () => {
      await clicar('Salvar alterações');
      envio().flush(null, { status: 401, statusText: 'x' });
      harness.fixture.detectChanges();

      expect(texto()).not.toContain('Não foi possível salvar.');
      await estabilizar();
      expect(url()).toBe('/entrar');
    });

    it('não envia duas vezes nem deixa descartar durante o envio', async () => {
      await digitar('Nome completo', 'Bia Lima');
      await clicar('Salvar alterações');
      await clicar('Salvar alterações');
      await clicar('Descartar');

      expect(input('Nome completo').value).toBe('Bia Lima');
      await concluir({ ...DADOS, nome: 'Bia Lima' });
    });

    it('não sobrescreve o que foi digitado durante o envio', async () => {
      await digitar('Nome completo', 'Bia');
      await clicar('Salvar alterações');
      await digitar('Nome completo', 'Bia Lima');
      await concluir({ ...DADOS, nome: 'Bia' });

      expect(input('Nome completo').value).toBe('Bia Lima');
    });

    it('o aviso não some sozinho, para não levar o foco junto', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      await clicar('Salvar alterações');
      await concluir(DADOS);
      await vi.advanceTimersByTimeAsync(60_000);

      expect(aviso()).toContain('Dados atualizados.');
    });

    it('depois do OK no aviso, o foco volta ao botão de salvar', async () => {
      await clicar('Salvar alterações');
      await concluir(DADOS);
      botao('OK').focus();
      await clicar('OK');

      expect(document.activeElement).toBe(botao('Salvar alterações'));
    });

    it('fecha o aviso ao sair da tela', async () => {
      await clicar('Salvar alterações');
      await concluir(DADOS);
      await clicar('Ana Souza');
      await clicar('Sair');

      await vi.waitFor(() => expect(aviso()).not.toContain('Dados atualizados.'));
    });
  });
});

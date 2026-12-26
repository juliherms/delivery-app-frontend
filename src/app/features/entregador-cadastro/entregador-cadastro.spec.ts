import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { provideRouter } from '@angular/router';
import { EntregadorCadastro } from './entregador-cadastro';

describe('Cadastro de entregador', () => {
  let fixture: ComponentFixture<EntregadorCadastro>;
  let http: HttpTestingController;
  let tela: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(EntregadorCadastro);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  const input = (campo: string) =>
    tela.querySelector<HTMLInputElement>(`input[formcontrolname=${campo}]`)!;

  function digitar(campo: string, valor: string) {
    input(campo).value = valor;
    input(campo).dispatchEvent(new Event('input'));
  }

  async function escolherVeiculo(veiculo: string) {
    const lista = await TestbedHarnessEnvironment.loader(fixture).getHarness(MatSelectHarness);
    await lista.clickOptions({ text: veiculo });
  }

  async function enviar() {
    tela.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await fixture.whenStable();
  }

  async function preencherEEnviar(trocas: Record<string, string> = {}, veiculo = 'Moto') {
    const valores = {
      nome: '  João Pereira ',
      email: 'joao@exemplo.com',
      senha: ' minhasenha ',
      cpf: '529.982.247-25',
      ...trocas,
    };
    for (const [campo, valor] of Object.entries(valores)) digitar(campo, valor);
    if (veiculo) await escolherVeiculo(veiculo);
    await enviar();
  }

  const erroDe = (campo: string) =>
    tela
      .querySelector(`[formcontrolname=${campo}]`)!
      .closest('mat-form-field')!
      .querySelector('mat-error')
      ?.textContent?.trim();
  const aviso = () => tela.querySelector('[role=alert].erro-geral')?.textContent?.trim();
  const marcados = () => [...tela.querySelectorAll('mat-error')].map((e) => e.textContent?.trim());
  const focado = () => document.activeElement?.getAttribute('formcontrolname');
  const requisicao = () => http.expectOne({ method: 'POST', url: '/api/v1/entregadores' });

  async function responder(status: number, corpo: object | null) {
    await preencherEEnviar();
    requisicao().flush(corpo, { status, statusText: 'x' });
    await fixture.whenStable();
  }

  it.each(['Moto', 'Bicicleta', 'Carro'])('envia o corpo do contrato com %s', async (veiculo) => {
    await preencherEEnviar({}, veiculo);

    expect(requisicao().request.body).toStrictEqual({
      nome: 'João Pereira',
      email: 'joao@exemplo.com',
      senha: ' minhasenha ',
      cpf: '529.982.247-25',
      veiculo,
    });
  });

  it('começa sem veículo escolhido e não envia sem ele', async () => {
    await preencherEEnviar({}, '');

    http.expectNone('/api/v1/entregadores');
    expect(erroDe('veiculo')).toBe('Selecione o veículo.');
    expect(focado()).toBe('veiculo');
  });

  it('marca os obrigatórios no envio vazio e foca o primeiro', async () => {
    await enviar();

    http.expectNone('/api/v1/entregadores');
    for (const campo of ['nome', 'email', 'senha', 'cpf']) {
      expect(erroDe(campo), campo).toBe('Campo obrigatório.');
    }
    expect(erroDe('veiculo')).toBe('Selecione o veículo.');
    expect(focado()).toBe('nome');
  });

  it.each([
    ['nome', '   ', 'Campo obrigatório.'],
    ['email', 'joao@', 'Informe um email válido.'],
    ['senha', '1234567', 'A senha deve ter de 8 a 72 caracteres.'],
    ['cpf', '529.982.247-24', 'CPF inválido.'],
    ['cpf', '111.111.111-11', 'CPF inválido.'],
    ['cpf', '5299822472', 'CPF inválido.'],
  ])('%s = "%s" mostra o erro e não envia', async (campo, valor, mensagem) => {
    await preencherEEnviar({ [campo]: valor });

    http.expectNone('/api/v1/entregadores');
    expect(erroDe(campo)).toBe(mensagem);
  });

  it('aceita CPF cujo dígito verificador vem do resto 10', async () => {
    await preencherEEnviar({ cpf: '100.000.001-08' });

    expect(requisicao().request.body.cpf).toBe('100.000.001-08');
  });

  it('formata o CPF colado sem pontuação', async () => {
    digitar('cpf', '52998224725');
    await fixture.whenStable();

    expect(input('cpf').value).toBe('529.982.247-25');
  });

  it('troca o formulário pelo cartão de sucesso após o 201 e foca o título', async () => {
    await responder(201, { nome: 'João Pereira' });

    expect(tela.querySelector('form')).toBeNull();
    expect(tela.textContent).toContain('Pendente de aprovação');
    expect(tela.textContent!.replace(/\s+/g, ' ')).toContain(
      'João Pereira, seu cadastro foi recebido. Você já pode entrar com email e senha; o Admin ainda vai conferir seus dados.',
    );
    expect(document.activeElement?.textContent?.trim()).toBe('Cadastro recebido');
  });

  it.each([
    ['CPF já cadastrado.', 'cpf', 'Este CPF já está cadastrado.'],
    ['Email já cadastrado.', 'email', 'Este email já está cadastrado.'],
  ])('409 "%s" marca só o campo %s', async (detail, campo, mensagem) => {
    await responder(409, { detail });

    expect(erroDe(campo)).toBe(mensagem);
    expect(marcados()).toEqual([mensagem]);
    expect(focado()).toBe(campo);
  });

  it.each(['nome', 'email', 'senha', 'cpf', 'veiculo'])(
    '400 em %s marca o campo',
    async (campo) => {
      await responder(400, { errors: [{ campo, mensagem: 'Recusado' }] });

      expect(erroDe(campo)).toBe('Recusado');
      expect(aviso()).toBeUndefined();
    },
  );

  it('mostra o aviso geral na falha, mantém os dados e não envia duas vezes', async () => {
    await preencherEEnviar();
    await enviar();
    requisicao().error(new ProgressEvent('error'));
    await fixture.whenStable();

    expect(aviso()).toBe('Não foi possível concluir o cadastro. Tente novamente.');
    expect(input('senha').value).toBe(' minhasenha ');
  });

  const painel = () => tela.querySelector('aside')!;
  const texto = (e: Element) => e.textContent!.replace(/\s+/g, ' ').trim();

  it('explica no painel o que acontece depois do envio', () => {
    expect(texto(painel().querySelector('h2')!)).toBe('Depois de enviar');
    expect([...painel().querySelectorAll('dt')].map(texto)).toEqual([
      'Situação',
      'Disponível para entregas',
    ]);
    expect([...painel().querySelectorAll('dd')].map(texto)).toEqual([
      'Pendente de aprovação',
      'Não',
    ]);
    expect([...painel().querySelectorAll('li')].map(texto)).toEqual([
      'Você já pode entrar com email e senha.',
      'O Admin confere seus dados e aprova o cadastro.',
      'Aprovado, você pode ligar sua disponibilidade e começar a aceitar entregas.',
    ]);
  });

  it('mantém o painel junto ao cartão de sucesso', async () => {
    await responder(201, { nome: 'João Pereira' });

    expect(painel()).not.toBeNull();
  });

  it('informa ao leitor de tela que os cinco campos são obrigatórios', () => {
    for (const campo of ['nome', 'email', 'senha', 'cpf']) {
      expect(input(campo).required, campo).toBe(true);
    }
    expect(tela.querySelector('mat-select')!.getAttribute('aria-required')).toBe('true');
  });
});

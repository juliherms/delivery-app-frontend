import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';

describe('Cadastro de cliente', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create('/clientes/cadastro');
    await estabilizar();
  });

  afterEach(() => http.verify());

  const estabilizar = () => harness.fixture.whenStable();
  const tela = () => harness.routeNativeElement!;
  const texto = () => tela().textContent!.replace(/\s+/g, ' ');
  const alerta = () => tela().querySelector<HTMLElement>('[role=alert]');
  const textoDoAlerta = () => alerta()?.textContent!.replace(/\s+/g, ' ').trim();
  const input = (campo: string) =>
    tela().querySelector<HTMLInputElement>(`input[formcontrolname=${campo}]`)!;
  const erroDe = (campo: string) =>
    tela()
      .querySelector(`[formcontrolname=${campo}]`)!
      .closest('mat-form-field')!
      .querySelector('mat-error')
      ?.textContent?.trim();
  const marcados = () =>
    [...tela().querySelectorAll('mat-error')].map((e) => e.textContent!.trim());
  const focado = () => document.activeElement?.getAttribute('formcontrolname');

  function digitar(campo: string, valor: string) {
    input(campo).value = valor;
    input(campo).dispatchEvent(new Event('input'));
  }

  async function enviar() {
    tela().querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await estabilizar();
  }

  async function preencherEEnviar(trocas: Record<string, string> = {}) {
    const valores = {
      nome: '  Ana Souza ',
      email: ' ana@exemplo.com ',
      telefone: '85998765432',
      cpf: '52998224725',
      senha: ' senha forte ',
      cep: '60160230',
      logradouro: 'Rua Silva Paulet',
      numero: '1200',
      complemento: '',
      bairro: 'Aldeota',
      cidade: 'Fortaleza',
      ...trocas,
    };
    for (const [campo, valor] of Object.entries(valores)) digitar(campo, valor);
    const uf = await TestbedHarnessEnvironment.loader(harness.fixture).getHarness(MatSelectHarness);
    await uf.clickOptions({ text: 'CE' });
    await enviar();
  }

  const requisicao = () => http.expectOne({ method: 'POST', url: '/api/v1/clientes' });

  async function responder(status: number, corpo: object | null) {
    requisicao().flush(corpo, { status, statusText: 'x' });
    await estabilizar();
  }

  const pedido = {
    nome: 'Ana Souza',
    email: 'ana@exemplo.com',
    senha: ' senha forte ',
    cpf: '529.982.247-25',
    telefone: '(85) 99876-5432',
    endereco: {
      logradouro: 'Rua Silva Paulet',
      numero: '1200',
      bairro: 'Aldeota',
      cidade: 'Fortaleza',
      uf: 'CE',
      cep: '60160-230',
    },
  };

  it('envia o cadastro no formato do contrato', async () => {
    await preencherEEnviar();

    const req = requisicao();
    expect(req.request.body).toStrictEqual(pedido);
    req.flush(null, { status: 500, statusText: 'x' });
  });

  it('mostra os textos da tela e o cabeçalho sem público', () => {
    expect(tela().querySelector('h1')!.textContent!.trim()).toBe('Criar conta de cliente');
    expect(texto()).toContain('Com a conta você faz pedidos e acompanha o status de cada um.');
    expect(texto()).toContain('Dados pessoais');
    expect(texto()).toContain('Endereço de entrega');
    expect(texto()).toContain(
      'É o endereço usado nos pedidos, a menos que você escolha outro na hora de pedir.',
    );
    expect(texto()).toContain('Usado para entrar. Não pode ser trocado depois.');
    expect(texto()).toContain('Pelo menos 8 caracteres.');
    expect(tela().querySelector('header')!.textContent).not.toContain('para');
    expect(tela().querySelector('.mat-mdc-form-field-required-marker')).toBeNull();
  });

  it('não envia vazio, marca os obrigatórios e foca o primeiro', async () => {
    await enviar();

    for (const campo of [
      'nome',
      'email',
      'telefone',
      'cpf',
      'senha',
      'cep',
      'logradouro',
      'numero',
      'bairro',
      'cidade',
    ]) {
      expect(erroDe(campo), campo).toBe('Campo obrigatório.');
    }
    expect(erroDe('uf')).toBe('Selecione a UF.');
    expect(erroDe('complemento')).toBeUndefined();
    expect(focado()).toBe('nome');
  });

  it.each([
    ['telefone', '99876543', 'Informe o telefone com DDD.'],
    ['telefone', '859987654', 'Informe o telefone com DDD.'],
    ['cpf', '529.982.247-24', 'CPF inválido.'],
    ['email', 'ana@', 'Informe um email válido.'],
    ['senha', '1234567', 'A senha deve ter de 8 a 72 caracteres.'],
  ])('%s = "%s" mostra o erro e não envia', async (campo, valor, mensagem) => {
    await preencherEEnviar({ [campo]: valor });

    expect(erroDe(campo)).toBe(mensagem);
    expect(focado()).toBe(campo);
  });

  it.each([
    ['85', '(85'],
    ['8532221234', '(85) 3222-1234'],
    ['85998765432', '(85) 99876-5432'],
    ['(85) 99876-54321', '(85) 99876-5432'],
    ['+55 85 99876-5432', '(85) 99876-5432'],
    ['+55 (85) 3222-1234', '(85) 3222-1234'],
    ['55998765432', '(55) 99876-5432'],
  ])('formata o telefone "%s" como "%s"', (digitado, esperado) => {
    digitar('telefone', digitado);

    expect(input('telefone').value).toBe(esperado);
  });

  it.each([
    ['+5585998765432', '(85) 99876-5432'],
    ['55998765432', '(55) 99876-5432'],
    ['559987654321', '(55) 99876-5432'],
  ])('digitando "%s" tecla a tecla fica "%s"', (teclas, esperado) => {
    // Cada tecla entra onde o cursor está, como no navegador.
    for (const tecla of teclas) {
      const campo = input('telefone');
      campo.setRangeText(tecla, campo.selectionStart!, campo.selectionEnd!, 'end');
      campo.dispatchEvent(new Event('input'));
    }

    expect(input('telefone').value).toBe(esperado);
  });

  it.each([
    ['5585998765432', '(85) 99876-5432'],
    ['558532221234', '(85) 3222-1234'],
  ])('colar "%s", com o 55 do país e sem "+", fica "%s"', (colado, esperado) => {
    digitar('telefone', colado);

    expect(input('telefone').value).toBe(esperado);
  });

  it('aceita telefone fixo', async () => {
    await preencherEEnviar({ telefone: '8532221234' });

    const req = requisicao();
    expect(req.request.body.telefone).toBe('(85) 3222-1234');
    req.flush(null, { status: 500, statusText: 'x' });
  });

  it('troca o formulário pelo cartão de conta criada e leva o foco ao título', async () => {
    await preencherEEnviar();
    await responder(201, { nome: 'Ana Souza' });

    expect(tela().querySelector('form')).toBeNull();
    expect(document.activeElement?.textContent?.trim()).toBe('Conta criada');
    expect(texto()).toContain(
      'Ana Souza, sua conta foi criada. No primeiro acesso, depois de email e senha, você recebe um código por email.',
    );
    expect(tela().querySelector('.sucesso a')!.getAttribute('href')).toBe('/entrar');
  });

  describe('email já cadastrado', () => {
    const conflito = { detail: 'Email já cadastrado.' };

    it('avisa no topo com o link para entrar, sem marcar campos e mantendo o digitado', async () => {
      await preencherEEnviar();
      await responder(409, conflito);

      expect(textoDoAlerta()).toBe(
        'Já existe uma conta com este email. Se for você, entre por aqui.',
      );
      expect(alerta()!.querySelector('a')!.getAttribute('href')).toBe('/entrar');
      expect(alerta()!.compareDocumentPosition(tela().querySelector('form')!)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      expect(document.activeElement).toBe(alerta());
      expect(marcados()).toEqual([]);
      expect(input('nome').value).toBe('  Ana Souza ');
    });

    it('não avisa se o email foi corrigido enquanto o envio estava em andamento', async () => {
      await preencherEEnviar();
      digitar('email', 'outro@exemplo.com');
      await responder(409, conflito);

      expect(alerta()).toBeNull();
    });

    it('some também quando o envio seguinte é barrado na validação', async () => {
      await preencherEEnviar();
      await responder(409, conflito);
      digitar('email', 'ana@');
      await enviar();

      expect(alerta()).toBeNull();
      expect(erroDe('email')).toBe('Informe um email válido.');
    });

    it('some no envio seguinte e volta a receber o foco se repetir', async () => {
      await preencherEEnviar();
      await responder(409, conflito);
      await enviar();

      expect(alerta()).toBeNull();
      await responder(409, conflito);
      expect(document.activeElement).toBe(alerta());
    });
  });

  describe('CPF já cadastrado', () => {
    const conflito = { detail: 'CPF já cadastrado.' };

    it('marca o campo e também avisa no topo, com o link para entrar e o foco nele', async () => {
      await preencherEEnviar();
      await responder(409, conflito);

      expect(erroDe('cpf')).toBe('Este CPF já está cadastrado.');
      expect(marcados()).toEqual(['Este CPF já está cadastrado.']);
      expect(textoDoAlerta()).toBe(
        'Já existe uma conta com este CPF. Se for você, entre por aqui.',
      );
      expect(alerta()!.querySelector('a')!.getAttribute('href')).toBe('/entrar');
      expect(document.activeElement).toBe(alerta());
    });

    it('não avisa se o CPF foi corrigido enquanto o envio estava em andamento', async () => {
      await preencherEEnviar();
      digitar('cpf', '11144477735');
      await responder(409, conflito);

      expect(alerta()).toBeNull();
      expect(marcados()).toEqual([]);
    });

    it('o aviso fica se a pessoa reenvia sem corrigir o CPF', async () => {
      await preencherEEnviar();
      await responder(409, conflito);
      await enviar();

      expect(textoDoAlerta()).toContain('com este CPF');
      expect(focado()).toBe('cpf');
      http.expectNone('/api/v1/clientes');
    });

    it('o aviso some no envio seguinte, já com o CPF corrigido', async () => {
      await preencherEEnviar();
      await responder(409, conflito);
      digitar('cpf', '11144477735');
      await enviar();

      expect(alerta()).toBeNull();
      await responder(500, null);
    });
  });

  it.each([
    'nome',
    'email',
    'senha',
    'cpf',
    'telefone',
    'endereco.cep',
    'endereco.cidade',
    'endereco.uf',
  ])('400 em %s marca o campo', async (campo) => {
    await preencherEEnviar();
    await responder(400, { errors: [{ campo, mensagem: 'Recusado' }] });

    expect(erroDe(campo.replace('endereco.', ''))).toBe('Recusado');
  });

  it('com a API fora do ar avisa e não perde nada', async () => {
    await preencherEEnviar();
    requisicao().error(new ProgressEvent('error'));
    await estabilizar();

    expect(textoDoAlerta()).toBe('Não foi possível concluir o cadastro. Tente novamente.');
    expect(input('telefone').value).toBe('(85) 99876-5432');
    expect(input('senha').value).toBe(' senha forte ');
  });

  it('tem Cancelar e Entrar levando ao login', () => {
    const links = [...tela().querySelectorAll('a')].map((a) => [
      a.textContent!.trim(),
      a.getAttribute('href'),
    ]);

    expect(links).toEqual([
      ['Entrar', '/entrar'],
      ['Cancelar', '/entrar'],
    ]);
  });
});

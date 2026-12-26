import { LiveAnnouncer } from '@angular/cdk/a11y';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroupDirective, NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS, MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar, MatSnackBarRef } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { ClienteApi } from '../../core/api/cliente-api';
import { ClienteResponse } from '../../core/api/cliente.models';
import { Sessao } from '../../core/auth/sessao';
import { vigiarVencimento } from '../../core/auth/vigiar-vencimento';
import { interpretarErro } from '../../shared/cadastro/erros-da-api';
import { focarPrimeiroErro, marcarCampos, mensagemDeErro } from '../../shared/cadastro/formulario';
import { Mascara, formatarTelefone } from '../../shared/mascara';
import * as v from '../../shared/validadores';

const CAMPOS = { nome: 'nome', telefone: 'telefone' } as const;
const FALHA_AO_SALVAR = 'Não foi possível salvar. Tente novamente.';

/** `***.456.789-**`: o bastante para a pessoa reconhecer o próprio CPF. */
function mascararCpf(cpf: string): string {
  const d = cpf.replace(/\D/g, '');
  return d.length === 11 ? `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**` : '***';
}

@Component({
  selector: 'app-minha-conta',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Mascara,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatMenuModule,
  ],
  templateUrl: './minha-conta.html',
  styleUrl: './minha-conta.scss',
  providers: [
    {
      provide: MAT_FORM_FIELD_DEFAULT_OPTIONS,
      useValue: { hideRequiredMarker: true, subscriptSizing: 'dynamic' },
    },
  ],
})
export class MinhaConta {
  private readonly api = inject(ClienteApi);
  private readonly sessao = inject(Sessao);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly snackBar = inject(MatSnackBar);
  private readonly anunciador = inject(LiveAnnouncer);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private confirmacao?: MatSnackBarRef<unknown>;
  private readonly formulario = viewChild(FormGroupDirective);

  private readonly usuario = this.sessao.atual();

  protected readonly cliente = signal<ClienteResponse | null>(null);
  protected readonly falhou = signal(false);
  protected readonly salvando = signal(false);
  protected readonly aviso = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    nome: ['', v.obrigatorio],
    telefone: ['', v.telefone],
  });

  /** Até os dados chegarem, o cabeçalho mostra o email da sessão. */
  protected readonly nome = computed(() => this.cliente()?.nome ?? this.usuario?.email ?? '');
  protected readonly inicial = computed(() => this.nome().trim().charAt(0).toUpperCase());

  protected readonly dados = computed(() => {
    const cliente = this.cliente();
    if (!cliente) return null;
    return { email: cliente.email, cpf: mascararCpf(cliente.cpf) };
  });

  protected readonly endereco = computed(() => {
    const e = this.cliente()?.enderecos[0];
    if (!e) return null;
    const cep = e.cep.replace(/^(\d{5})(\d{3})$/, '$1-$2');
    return {
      rua: [e.logradouro, e.numero, e.complemento].filter(Boolean).join(', '),
      local: `${e.bairro} · ${e.cidade}/${e.uf} · ${cep}`,
    };
  });

  constructor() {
    if (this.usuario) vigiarVencimento(this.usuario.venceEm);
    this.carregar();
    // O aviso é global: sem isto ele acompanharia a pessoa para a próxima tela.
    this.destroyRef.onDestroy(() => this.confirmacao?.dismiss());
  }

  /** O botão some ao ser acionado: sem levar o foco a outro lugar, ele se perderia. */
  protected tentarNovamente(): void {
    this.tela.querySelector('h1')!.focus();
    this.carregar();
  }

  private carregar(): void {
    this.falhou.set(false);
    // Um `role="status"` que já nasce com texto costuma passar em silêncio.
    void this.anunciador.announce('Carregando seus dados…', 1000);
    this.api
      .meusDados()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cliente) => {
          this.form.reset(this.valoresDe(cliente));
          this.cliente.set(cliente);
        },
        // No 401 o interceptor já encerra a sessão e leva ao login.
        error: (erro: HttpErrorResponse) => {
          if (erro.status !== 401) this.falhou.set(true);
        },
      });
  }

  protected erro(campo: keyof typeof this.form.controls): string {
    return mensagemDeErro(this.form.controls[campo]);
  }

  /** Volta ao que está salvo na API. */
  protected descartar(): void {
    const cliente = this.cliente();
    if (!cliente || this.salvando()) return;
    this.aviso.set(null);
    // `form.reset` manteria a tela como enviada, e o erro de um telefone antigo continuaria à vista.
    this.formulario()!.resetForm(this.valoresDe(cliente));
  }

  protected salvar(): void {
    if (this.salvando()) return;
    if (this.form.invalid) return focarPrimeiroErro(this.tela, this.form);
    this.salvando.set(true);
    this.aviso.set(null);
    this.confirmacao?.dismiss();
    const enviado = this.form.getRawValue();
    this.api
      .alterarMeusDados({ nome: enviado.nome.trim(), telefone: enviado.telefone })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cliente) => this.aoSalvar(cliente, enviado),
        error: (erro: HttpErrorResponse) => this.aoFalhar(erro, enviado),
      });
  }

  private aoSalvar(cliente: ClienteResponse, enviado: { nome: string; telefone: string }): void {
    const salvo = this.valoresDe(cliente);
    for (const campo of ['nome', 'telefone'] as const) {
      // Editado durante o envio: o que a pessoa está digitando fica.
      const controle = this.form.controls[campo];
      if (controle.value === enviado[campo]) controle.reset(salvo[campo]);
    }
    this.cliente.set(cliente);
    this.salvando.set(false);
    this.confirmacao = this.snackBar.open('Dados atualizados.', 'OK', {
      panelClass: 'aviso-salvo',
    });
    // O "OK" some junto com o aviso: sem isto o foco se perderia.
    this.confirmacao
      .onAction()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.tela.querySelector<HTMLElement>('button[type=submit]')!.focus());
  }

  private aoFalhar(erro: HttpErrorResponse, enviado: { nome: string; telefone: string }): void {
    this.salvando.set(false);
    // No 401 o interceptor já encerra a sessão e leva ao login.
    if (erro.status === 401) return;
    const falha = interpretarErro(erro, CAMPOS, {}, FALHA_AO_SALVAR);
    marcarCampos(this.form, enviado, falha.campos);
    this.aviso.set(falha.aviso);
    focarPrimeiroErro(this.tela, this.form);
  }

  private valoresDe(cliente: ClienteResponse) {
    return { nome: cliente.nome, telefone: formatarTelefone(cliente.telefone) };
  }

  protected sair(): void {
    this.sessao.encerrar();
    void this.router.navigate(['/entrar']);
  }
}

import { LiveAnnouncer } from '@angular/cdk/a11y';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS, MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { AuthApi } from '../../core/api/auth-api';
import { LoginResponse } from '../../core/api/auth.models';
import { Sessao } from '../../core/auth/sessao';
import { focarPrimeiroErro, mensagemDeErro } from '../../shared/cadastro/formulario';
import * as v from '../../shared/validadores';
import { abrirSessao } from './abrir-sessao';
import { Alerta } from './alerta';
import { EtapaCodigo } from './etapa-codigo';
import { FALHA, FALHA_NO_ENVIO_DO_CODIGO } from './mensagens';

function mensagemDoLogin(status: number): string {
  if (status === 401) return 'Email ou senha inválidos.';
  // Só o login de cliente responde 503: o código não pôde ser enviado.
  return status === 503 ? FALHA_NO_ENVIO_DO_CODIGO : FALHA;
}

@Component({
  selector: 'app-entrar',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    EtapaCodigo,
    Alerta,
  ],
  templateUrl: './entrar.html',
  styleUrl: './entrar.scss',
  providers: [{ provide: MAT_FORM_FIELD_DEFAULT_OPTIONS, useValue: { hideRequiredMarker: true } }],
})
export class Entrar {
  private readonly api = inject(AuthApi);
  private readonly sessao = inject(Sessao);
  private readonly router = inject(Router);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);

  protected readonly expirou = signal(this.sessao.consumirExpiracao());
  protected readonly enviando = signal(false);
  protected readonly aviso = signal<string | null>(null);
  /** Preenchido enquanto o cliente informa o código. */
  protected readonly etapa = signal<{ email: string; desafio: string } | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', v.email],
    senha: ['', v.obrigatorio],
  });

  constructor() {
    // Um `role="status"` que já nasce com texto costuma passar em silêncio.
    if (this.expirou()) void inject(LiveAnnouncer).announce('Sua sessão expirou.', 1000);
  }

  protected erro(campo: keyof typeof this.form.controls): string {
    return mensagemDeErro(this.form.controls[campo]);
  }

  protected enviar(): void {
    if (this.enviando()) return;
    if (this.form.invalid) return focarPrimeiroErro(this.tela, this.form);
    this.enviando.set(true);
    this.aviso.set(null);
    this.expirou.set(false);
    const { email, senha } = this.form.getRawValue();
    // Quem sai da tela desiste: a resposta atrasada não pode tirar a pessoa de outra página.
    const login$ = this.api.login({ email: email.trim(), senha });
    login$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (resposta) => this.concluir(email.trim(), resposta),
      error: (erro: HttpErrorResponse) => this.falhar(mensagemDoLogin(erro.status)),
    });
  }

  /** Sai da etapa do código. O email fica; a senha é pedida de novo. */
  protected voltar(aviso: string | null = null): void {
    this.etapa.set(null);
    this.aviso.set(aviso);
    this.form.controls.senha.reset();
    afterNextRender(
      () => this.tela.querySelector<HTMLElement>('[formcontrolname=senha]')!.focus(),
      { injector: this.injector },
    );
  }

  protected recusar(): void {
    this.voltar('Não foi possível reenviar o código. Entre novamente.');
  }

  private concluir(email: string, resposta: LoginResponse): void {
    if ('desafio' in resposta) {
      this.etapa.set({ email, desafio: resposta.desafio });
      this.enviando.set(false);
      return;
    }
    abrirSessao(this.sessao, this.router, resposta, () => this.falhar(FALHA));
  }

  private falhar(mensagem: string): void {
    this.aviso.set(mensagem);
    this.enviando.set(false);
  }
}

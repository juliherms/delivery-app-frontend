import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, inject, signal } from '@angular/core';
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

const FALHA = 'Não foi possível entrar. Tente novamente.';

@Component({
  selector: 'app-entrar',
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule],
  templateUrl: './entrar.html',
  styleUrls: ['../../shared/cadastro/cadastro.scss', './entrar.scss'],
  providers: [{ provide: MAT_FORM_FIELD_DEFAULT_OPTIONS, useValue: { hideRequiredMarker: true } }],
})
export class Entrar {
  private readonly api = inject(AuthApi);
  private readonly sessao = inject(Sessao);
  private readonly router = inject(Router);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private readonly destroyRef = inject(DestroyRef);

  protected readonly expirou = signal(this.sessao.consumirExpiracao());
  protected readonly enviando = signal(false);
  protected readonly aviso = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', v.email],
    senha: ['', v.obrigatorio],
  });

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
      next: (resposta) => this.concluir(resposta),
      error: (erro: HttpErrorResponse) =>
        this.falhar(erro.status === 401 ? 'Email ou senha inválidos.' : FALHA),
    });
  }

  private concluir(resposta: LoginResponse): void {
    // A etapa do código do cliente ainda não existe.
    if ('desafio' in resposta) {
      return this.falhar('O acesso de clientes ainda não está disponível.');
    }
    if (!this.sessao.iniciar(resposta)) return this.falhar(FALHA);
    this.router.navigate(['/inicio']).catch(() => this.falhar(FALHA));
  }

  private falhar(mensagem: string): void {
    this.aviso.set(mensagem);
    this.enviando.set(false);
  }
}

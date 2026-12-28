import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  afterNextRender,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormGroupDirective,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { AuthApi } from '../../core/api/auth-api';
import { abrirDestino } from '../../core/auth/destino';
import { Sessao } from '../../core/auth/sessao';
import { mensagemDeErro } from '../../shared/cadastro/formulario';
import { Mascara } from '../../shared/mascara';
import { abrirSessao } from './abrir-sessao';
import { Alerta } from './alerta';
import { FALHA, FALHA_NO_ENVIO_DO_CODIGO } from './mensagens';

/** Intervalo mínimo da API entre dois códigos. */
const ESPERA_SEGUNDOS = 60;

function seisDigitos(controle: AbstractControl<string>): ValidationErrors | null {
  return /^\d{6}$/.test(controle.value) ? null : { mensagem: 'Informe os 6 dígitos do código.' };
}

@Component({
  selector: 'app-etapa-codigo',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    Mascara,
    Alerta,
  ],
  templateUrl: './etapa-codigo.html',
  styleUrl: './etapa-codigo.scss',
})
export class EtapaCodigo implements OnInit {
  readonly email = input.required<string>();
  readonly desafioInicial = input.required<string>();
  readonly voltar = output<void>();
  /** A API não aceita mais o desafio: só entrando de novo. */
  readonly recusado = output<void>();

  private readonly api = inject(AuthApi);
  private readonly sessao = inject(Sessao);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');
  private readonly formulario = viewChild.required(FormGroupDirective);

  /** Cada reenvio troca o desafio. Fica só em memória. */
  private desafio = '';
  private relogio?: ReturnType<typeof setInterval>;

  protected readonly restam = signal(ESPERA_SEGUNDOS);
  protected readonly ocupado = signal(false);
  protected readonly aviso = signal<string | null>(null);
  protected readonly reenviado = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    codigo: ['', seisDigitos],
  });

  constructor() {
    afterNextRender(() => this.focarCampo());
    this.destroyRef.onDestroy(() => clearInterval(this.relogio));
  }

  ngOnInit(): void {
    this.desafio = this.desafioInicial();
    this.contar();
  }

  protected erro(): string {
    return mensagemDeErro(this.form.controls.codigo);
  }

  protected confirmar(): void {
    if (this.ocupado()) return;
    // O código já foi aceito e só faltou abrir a página; a API não o aceitaria de novo.
    if (this.sessao.atual()) return this.abrirInicio();
    if (this.form.invalid) return this.focarCampo();
    this.iniciarPedido();
    const { codigo } = this.form.getRawValue();
    this.api
      .verificarCodigo({ desafio: this.desafio, codigo })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resposta) =>
          abrirSessao(this.sessao, this.router, resposta, () => this.falhar(FALHA)),
        error: (erro: HttpErrorResponse) => {
          if (erro.status !== 401) return this.falhar(FALHA);
          this.falhar('Código inválido ou expirado.');
          this.focarCampo();
        },
      });
  }

  protected reenviar(): void {
    // O foco saiu do campo para este botão; vazio, isso não é um erro de quem está esperando o código.
    const { codigo } = this.form.controls;
    if (!codigo.value) codigo.markAsUntouched();
    if (this.ocupado() || this.restam()) return;
    this.iniciarPedido();
    this.api
      .reenviarCodigo({ desafio: this.desafio })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ desafio }) => {
          this.desafio = desafio;
          // Também desfaz o "enviado" do formulário; só limpar o valor deixaria o erro à mostra.
          this.formulario().resetForm();
          this.reenviado.set(true);
          this.ocupado.set(false);
          this.contar();
          this.focarCampo();
        },
        error: (erro: HttpErrorResponse) => {
          if (erro.status === 401) return this.recusado.emit();
          if (erro.status !== 429) return this.falhar(FALHA_NO_ENVIO_DO_CODIGO);
          this.falhar('Aguarde um pouco para pedir um novo código.');
          this.contar();
        },
      });
  }

  private abrirInicio(): void {
    this.iniciarPedido();
    abrirDestino(this.router).catch(() => this.falhar(FALHA));
  }

  private iniciarPedido(): void {
    this.ocupado.set(true);
    this.aviso.set(null);
    this.reenviado.set(false);
  }

  private falhar(mensagem: string): void {
    this.aviso.set(mensagem);
    this.ocupado.set(false);
  }

  private focarCampo(): void {
    this.campo().nativeElement.focus();
  }

  /** Conta pela hora marcada: o temporizador atrasa em aba oculta e para se o computador dorme. */
  private contar(): void {
    let libera = Date.now() + ESPERA_SEGUNDOS * 1000;
    clearInterval(this.relogio);
    this.restam.set(ESPERA_SEGUNDOS);
    this.relogio = setInterval(() => {
      // Relógio atrasado durante a contagem não pode alongar a espera.
      libera = Math.min(libera, Date.now() + ESPERA_SEGUNDOS * 1000);
      const restam = Math.max(0, Math.ceil((libera - Date.now()) / 1000));
      this.restam.set(restam);
      if (!restam) clearInterval(this.relogio);
    }, 1000);
  }
}

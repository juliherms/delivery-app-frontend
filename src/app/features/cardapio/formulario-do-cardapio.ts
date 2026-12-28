import { HttpErrorResponse } from '@angular/common/http';
import {
  DestroyRef,
  Directive,
  ElementRef,
  afterNextRender,
  inject,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup } from '@angular/forms';
import { Observable } from 'rxjs';
import { CardapioApi } from '../../core/api/cardapio-api';
import { Conflitos, interpretarErro } from '../../shared/cadastro/erros-da-api';
import { focarPrimeiroErro, marcarCampos, mensagemDeErro } from '../../shared/cadastro/formulario';

const FALHA_AO_SALVAR = 'Não foi possível salvar. Tente novamente.';

/** O que os formulários de categoria e de produto têm em comum: envio, erros e fechamento. */
@Directive()
export abstract class FormularioDoCardapio<T> {
  readonly salva = output<T>();
  readonly fechado = output<void>();
  /** O item em edição, ou a categoria escolhida, já não existe na API. */
  readonly sumiu = output<void>();

  protected readonly api = inject(CardapioApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private readonly enviando = signal(false);
  /** Enquanto for `true` o formulário não pode ser fechado: a resposta se perderia. */
  readonly salvando = this.enviando.asReadonly();
  protected readonly aviso = signal<string | null>(null);

  abstract readonly form: FormGroup;

  constructor() {
    afterNextRender(() => this.focar());
  }

  focar(): void {
    this.tela.querySelector('input')!.focus();
  }

  protected erro(campo: string): string {
    return mensagemDeErro(this.form.get(campo)!);
  }

  protected fechar(): void {
    if (!this.salvando()) this.fechado.emit();
  }

  protected salvar(): void {
    if (this.salvando()) return;
    if (this.form.invalid) return focarPrimeiroErro(this.tela, this.form);
    this.enviando.set(true);
    this.aviso.set(null);
    this.enviar(this.form.getRawValue());
  }

  /** Monta a requisição com o que está nos campos e a entrega a `acompanhar`. */
  protected abstract enviar(valores: Record<string, unknown>): void;

  /** Se um 404 quer dizer que algo sumiu; senão, é uma falha como outra qualquer. */
  protected podeSumir(): boolean {
    return true;
  }

  /** Se o erro da API ainda diz respeito ao que está nos campos. */
  protected aindaVale(_campo: string, _enviado: Record<string, unknown>): boolean {
    return true;
  }

  protected acompanhar<C extends string>(
    chamada: Observable<T>,
    enviado: Record<string, unknown>,
    mapa: Record<string, C>,
    conflitos: Conflitos<C>,
  ): void {
    chamada.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (salvo) => this.salva.emit(salvo),
      error: (erro: HttpErrorResponse) => {
        this.enviando.set(false);
        // No 401 o interceptor já encerra a sessão e leva ao login.
        if (erro.status === 401) return;
        if (erro.status === 404 && this.podeSumir()) return this.sumiu.emit();
        const falha = interpretarErro(erro, mapa, conflitos, FALHA_AO_SALVAR);
        const campos = falha.campos.filter(([campo]) => this.aindaVale(campo, enviado));
        marcarCampos(this.form, enviado as Record<C, unknown>, campos);
        this.aviso.set(falha.aviso);
        focarPrimeiroErro(this.tela, this.form);
      },
    });
  }
}

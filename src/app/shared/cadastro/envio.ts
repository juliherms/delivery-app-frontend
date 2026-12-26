import { HttpErrorResponse } from '@angular/common/http';
import { ElementRef, Signal, effect, inject, signal } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { Observable } from 'rxjs';
import { ProblemDetails } from '../../core/api/problem-details';
import { Conflitos, interpretarErro } from './erros-da-api';
import { focarPrimeiroErro, marcarCampos } from './formulario';

interface Opcoes<V, R, C> {
  form: FormGroup<{ [K in keyof V]: FormControl<V[K]> }>;
  cadastrar: (valores: V) => Observable<R>;
  /** Caminho do campo na API → campo da tela. */
  campos: Record<string, C>;
  conflitos: Conflitos<C>;
  tituloSucesso: Signal<ElementRef<HTMLElement> | undefined>;
  /**
   * Os `409` que a tela também avisa no topo; o foco vai para o aviso. `casos` leva o `detail` ao
   * campo que o causou, que só é marcado se o mesmo `detail` estiver em `conflitos`.
   */
  conflitoNoTopo?: { casos: Record<string, C>; aviso: Signal<ElementRef<HTMLElement> | undefined> };
}

/** Envio de um cadastro: validação, trava de duplo envio, erros da API e foco. */
export function criarEnvio<V extends object, R, C extends keyof V & string>(
  opcoes: Opcoes<V, R, C>,
) {
  const tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const enviando = signal(false);
  const aviso = signal<string | null>(null);
  const cadastrado = signal<R | null>(null);
  const conflitoNoTopo = signal<C | null>(null);

  // Levar o foco ao título faz o leitor de tela anunciar o resultado.
  effect(() => opcoes.tituloSucesso()?.nativeElement.focus());
  effect(() => opcoes.conflitoNoTopo?.aviso()?.nativeElement.focus());

  /** Valor que causou o aviso do topo. */
  let recusado: unknown;

  function mostrarErro(erro: HttpErrorResponse, enviado: V): void {
    const detalhe = (erro.error as ProblemDetails | null)?.detail;
    const casos = opcoes.conflitoNoTopo?.casos;
    if (erro.status === 409 && casos && detalhe && Object.hasOwn(casos, detalhe)) {
      const campo = casos[detalhe];
      // Como nos erros de campo: editado durante o envio, o aviso falaria de outro valor.
      if (opcoes.form.get(campo)!.value === enviado[campo]) {
        recusado = enviado[campo];
        conflitoNoTopo.set(campo);
      }
      if (!Object.hasOwn(opcoes.conflitos, detalhe)) return enviando.set(false);
    }
    const falha = interpretarErro(erro, opcoes.campos, opcoes.conflitos);
    marcarCampos(opcoes.form, enviado as Record<C, unknown>, falha.campos);
    aviso.set(falha.aviso);
    focarPrimeiroErro(tela, opcoes.form);
    enviando.set(false);
  }

  function enviar(): void {
    if (enviando()) return;
    // Barrado na validação com o mesmo valor recusado, o aviso e o link continuam valendo.
    const campo = conflitoNoTopo();
    if (campo && (opcoes.form.valid || opcoes.form.get(campo)!.value !== recusado)) {
      conflitoNoTopo.set(null);
    }
    if (opcoes.form.invalid) return focarPrimeiroErro(tela, opcoes.form);
    enviando.set(true);
    aviso.set(null);
    const enviado = opcoes.form.getRawValue() as V;
    opcoes.cadastrar(enviado).subscribe({
      next: (resposta) => cadastrado.set(resposta),
      error: (erro: HttpErrorResponse) => mostrarErro(erro, enviado),
    });
  }

  return { enviando, aviso, cadastrado, conflitoNoTopo, enviar };
}

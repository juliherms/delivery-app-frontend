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
  /** Um `409` que a tela mostra em aviso próprio, fora dos campos; o foco vai para ele. */
  conflitoNoTopo?: {
    campo: C;
    detalhe: string;
    aviso: Signal<ElementRef<HTMLElement> | undefined>;
  };
}

/** Envio de um cadastro: validação, trava de duplo envio, erros da API e foco. */
export function criarEnvio<V extends object, R, C extends keyof V & string>(
  opcoes: Opcoes<V, R, C>,
) {
  const tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const enviando = signal(false);
  const aviso = signal<string | null>(null);
  const cadastrado = signal<R | null>(null);
  const conflitoNoTopo = signal(false);

  // Levar o foco ao título faz o leitor de tela anunciar o resultado.
  effect(() => opcoes.tituloSucesso()?.nativeElement.focus());
  effect(() => opcoes.conflitoNoTopo?.aviso()?.nativeElement.focus());

  function mostrarErro(erro: HttpErrorResponse, enviado: V): void {
    const detalhe = (erro.error as ProblemDetails | null)?.detail;
    const topo = opcoes.conflitoNoTopo;
    if (erro.status === 409 && topo && detalhe === topo.detalhe) {
      // Como nos erros de campo: editado durante o envio, o aviso falaria de outro valor.
      conflitoNoTopo.set(opcoes.form.get(topo.campo)!.value === enviado[topo.campo]);
      return enviando.set(false);
    }
    const falha = interpretarErro(erro, opcoes.campos, opcoes.conflitos);
    marcarCampos(opcoes.form, enviado as Record<C, unknown>, falha.campos);
    aviso.set(falha.aviso);
    focarPrimeiroErro(tela, opcoes.form);
    enviando.set(false);
  }

  function enviar(): void {
    if (enviando()) return;
    conflitoNoTopo.set(false);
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

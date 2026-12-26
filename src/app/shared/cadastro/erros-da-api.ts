import { HttpErrorResponse } from '@angular/common/http';
import { ProblemDetails } from '../../core/api/problem-details';

const ERRO_GERAL = 'Não foi possível concluir o cadastro. Tente novamente.';

/** A API não diz o campo do 409: só o texto de `detail` o identifica. */
export type Conflitos<C> = Record<string, [C, string]>;

export const EMAIL_EM_USO = 'Email já cadastrado.';

export const CONFLITO_EMAIL: Conflitos<'email'> = {
  [EMAIL_EM_USO]: ['email', 'Este email já está cadastrado.'],
};

export interface FalhaCadastro<C> {
  campos: [C, string][];
  aviso: string | null;
}

/** `mapa` leva o caminho do campo na API ao campo da tela; `geral` é o aviso sem causa conhecida. */
export function interpretarErro<C>(
  { status, error }: HttpErrorResponse,
  mapa: Record<string, C>,
  conflitos: Conflitos<C>,
  geral = ERRO_GERAL,
): FalhaCadastro<C> {
  const problema = (error ?? {}) as ProblemDetails;

  if (status === 409) {
    const detalhe = problema.detail ?? '';
    if (Object.hasOwn(conflitos, detalhe)) return { campos: [conflitos[detalhe]], aviso: null };
  }

  if (status === 400) {
    if (!problema.errors?.length) return { campos: [], aviso: problema.detail ?? geral };
    const campos: [C, string][] = [];
    const semCampo: string[] = [];
    for (const { campo, mensagem } of problema.errors) {
      if (Object.hasOwn(mapa, campo)) campos.push([mapa[campo], mensagem]);
      else semCampo.push(mensagem);
    }
    return { campos, aviso: semCampo.join(' ') || null };
  }

  return { campos: [], aviso: geral };
}

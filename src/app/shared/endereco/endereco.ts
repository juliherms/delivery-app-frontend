import { Endereco } from '../../core/api/endereco.models';
import * as v from '../validadores';

export interface EnderecoForm {
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
}

/** Os controles ficam soltos no formulário da tela, para o foco e os erros da API os acharem. */
export const controlesDeEndereco = () => ({
  cep: ['', v.cep] as [string, typeof v.cep],
  logradouro: ['', v.obrigatorio] as [string, typeof v.obrigatorio],
  numero: ['', v.obrigatorio] as [string, typeof v.obrigatorio],
  complemento: '',
  bairro: ['', v.obrigatorio] as [string, typeof v.obrigatorio],
  cidade: ['', v.obrigatorio] as [string, typeof v.obrigatorio],
  uf: ['', v.uf] as [string, typeof v.uf],
});

export function montarEndereco(form: EnderecoForm): Endereco {
  const complemento = form.complemento.trim();
  return {
    logradouro: form.logradouro.trim(),
    numero: form.numero.trim(),
    ...(complemento && { complemento }),
    bairro: form.bairro.trim(),
    cidade: form.cidade.trim(),
    uf: form.uf,
    cep: form.cep.trim(),
  };
}

/** Caminho do campo na API → campo da tela. */
export const CAMPOS_DE_ENDERECO: Record<string, keyof EnderecoForm> = {
  'endereco.cep': 'cep',
  'endereco.logradouro': 'logradouro',
  'endereco.numero': 'numero',
  'endereco.complemento': 'complemento',
  'endereco.bairro': 'bairro',
  'endereco.cidade': 'cidade',
  'endereco.uf': 'uf',
};

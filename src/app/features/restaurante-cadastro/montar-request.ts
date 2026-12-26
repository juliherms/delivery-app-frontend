import { CadastrarRestauranteRequest } from '../../core/api/restaurante.models';
import { lerValor } from '../../shared/moeda';

export interface CadastroForm {
  nomeResponsavel: string;
  email: string;
  senha: string;
  nomeRestaurante: string;
  cnpj: string;
  taxaEntrega: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
}

export function montarRequest(form: CadastroForm): CadastrarRestauranteRequest {
  const complemento = form.complemento.trim();
  return {
    nomeResponsavel: form.nomeResponsavel.trim(),
    email: form.email.trim(),
    senha: form.senha,
    nomeRestaurante: form.nomeRestaurante.trim(),
    cnpj: form.cnpj.trim(),
    taxaEntrega: lerValor(form.taxaEntrega) ?? NaN,
    endereco: {
      logradouro: form.logradouro.trim(),
      numero: form.numero.trim(),
      ...(complemento && { complemento }),
      bairro: form.bairro.trim(),
      cidade: form.cidade.trim(),
      uf: form.uf,
      cep: form.cep.trim(),
    },
  };
}

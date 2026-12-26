import { CadastrarRestauranteRequest } from '../../core/api/restaurante.models';
import { EnderecoForm, montarEndereco } from '../../shared/endereco/endereco';
import { lerValor } from '../../shared/moeda';

export interface CadastroForm extends EnderecoForm {
  nomeResponsavel: string;
  email: string;
  senha: string;
  nomeRestaurante: string;
  cnpj: string;
  taxaEntrega: string;
}

export function montarRequest(form: CadastroForm): CadastrarRestauranteRequest {
  return {
    nomeResponsavel: form.nomeResponsavel.trim(),
    email: form.email.trim(),
    senha: form.senha,
    nomeRestaurante: form.nomeRestaurante.trim(),
    cnpj: form.cnpj.trim(),
    taxaEntrega: lerValor(form.taxaEntrega) ?? NaN,
    endereco: montarEndereco(form),
  };
}

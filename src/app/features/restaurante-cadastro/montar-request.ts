import { CadastrarRestauranteRequest } from '../../core/api/restaurante.models';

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

/** Aceita "7,90" e "7.90". Vazio vira NaN (e não 0), para a API recusar. */
function lerValor(texto: string): number {
  const limpo = texto.trim();
  if (!limpo) return NaN;
  return Number(limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo);
}

export function montarRequest(form: CadastroForm): CadastrarRestauranteRequest {
  const complemento = form.complemento.trim();
  return {
    nomeResponsavel: form.nomeResponsavel.trim(),
    email: form.email.trim(),
    senha: form.senha,
    nomeRestaurante: form.nomeRestaurante.trim(),
    cnpj: form.cnpj.trim(),
    taxaEntrega: lerValor(form.taxaEntrega),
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

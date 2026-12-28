import { Injectable } from '@angular/core';
import { Params } from '@angular/router';

/** A busca e a página em que a pessoa estava, para o cardápio devolvê-la a elas. */
@Injectable({ providedIn: 'root' })
export class UltimaBusca {
  parametros: Params = {};
}

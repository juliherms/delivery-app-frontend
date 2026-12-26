import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { autenticacao } from '../auth/autenticacao';

export const provideApi = () => provideHttpClient(withInterceptors([autenticacao]));

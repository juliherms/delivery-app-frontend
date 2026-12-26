import { HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { appConfig } from './app.config';
import { Sessao } from './core/auth/sessao';

describe('Configuração da aplicação', () => {
  it('manda o token nas chamadas dos próprios dados', () => {
    sessionStorage.clear();
    const jwt = `c.${btoa(JSON.stringify({ email: 'ana@exemplo.com', groups: ['CLIENTE'] }))}.a`;
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, provideHttpClientTesting()],
    });
    TestBed.inject(Sessao).iniciar({ token: jwt, expiresIn: 3600 });
    TestBed.inject(HttpClient).get('/api/v1/clientes/me').subscribe();

    const req = TestBed.inject(HttpTestingController).expectOne('/api/v1/clientes/me');
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${jwt}`);
  });
});

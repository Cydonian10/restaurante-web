import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query';
import { vi } from 'vitest';
import { authInterceptor } from '../../auth/interceptors/auth.interceptor';
import { AuthService } from '../../auth/services/auth.service';
import { UsuariosService } from './usuarios.service';

describe('UsuariosService', () => {
  const url = 'http://localhost:3000/api/v1/users';
  let service: UsuariosService;
  let requests: HttpTestingController;
  let client: QueryClient;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { token: vi.fn(() => 'jwt'), logout: vi.fn() } },
      ],
    });
    service = TestBed.inject(UsuariosService);
    requests = TestBed.inject(HttpTestingController);
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });
  afterEach(() => {
    requests.verify();
    client.clear();
  });

  it('envía paginación y filtros con autenticación', async () => {
    const result = client.fetchQuery(
      service.list({ page: 2, limit: 5, search: ' Ana ', role: 'MOZO' }),
    );
    const req = requests.expectOne((r) => r.url === url);
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('limit')).toBe('5');
    expect(req.request.params.get('search')).toBe('Ana');
    expect(req.request.params.get('role')).toBe('MOZO');
    req.flush({ items: [], page: 2, limit: 5, total: 0, totalPages: 0 });
    expect((await result).items).toEqual([]);
  });

  it('envía los datos de creación y el rol seleccionado', async () => {
    const data = {
      name: 'Ana',
      email: 'ana@example.com',
      password: 'password',
      role: 'ADMIN' as const,
    };
    const result = client.getMutationCache().build(client, service.create()).execute(data);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const req = requests.expectOne(url);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt');
    expect(req.request.body).toEqual(data);
    req.flush({ id: '1' });
    await result;
  });

  it('consulta el detalle y envía la edición con campos vacíos explícitos', async () => {
    const detail = client.fetchQuery(service.detail('1'));
    const get = requests.expectOne(`${url}/1`);
    expect(get.request.method).toBe('GET');
    get.flush({ id: '1', email: 'ana@example.com', role: 'MOZO', person: null });
    await detail;

    const data = {
      name: 'Ana',
      email: 'ana@example.com',
      role: 'MOZO' as const,
      lastName: null,
      phone: null,
      document: null,
      birthDate: null,
      residence: null,
    };
    const result = client
      .getMutationCache()
      .build(client, service.update())
      .execute({ id: '1', data });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const put = requests.expectOne(`${url}/1`);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual(data);
    put.flush({ id: '1', ...data });
    await result;
  });
});

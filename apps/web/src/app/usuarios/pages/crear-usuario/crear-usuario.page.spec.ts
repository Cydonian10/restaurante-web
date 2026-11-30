import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query';
import { vi } from 'vitest';
import { CrearUsuarioPage } from './crear-usuario.page';

describe('CrearUsuarioPage', () => {
  let requests: HttpTestingController;
  let client: QueryClient;
  beforeEach(() => {
    client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    TestBed.configureTestingModule({
      imports: [CrearUsuarioPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTanStackQuery(() => client),
      ],
    });
    requests = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    requests.verify();
    client.clear();
  });
  function fill(element: HTMLElement, id: string, value: string) {
    const input = element.querySelector('#' + id) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
  }
  it('valida campos obligatorios y conserva los datos al recibir correo duplicado', async () => {
    const fixture = TestBed.createComponent(CrearUsuarioPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    requests.expectNone((r) => r.method === 'POST');
    expect(element.querySelector('#name')?.getAttribute('aria-invalid')).toBe('true');
    fill(element, 'name', 'Ana');
    fill(element, 'email', 'ana@example.com');
    fill(element, 'password', 'password');
    fill(element, 'role', 'ADMIN');
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    await vi.waitFor(() => {
      const req = requests.expectOne((r) => r.url.endsWith('/users') && r.method === 'POST');
      expect(req.request.body.role).toBe('ADMIN');
      req.flush({}, { status: 409, statusText: 'Conflict' });
    });
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(element.textContent).toContain('El correo ya está registrado');
    });
    expect((element.querySelector('#name') as HTMLInputElement).value).toBe('Ana');
    expect((element.querySelector('#password') as HTMLInputElement).value).toBe('password');
  });
  it('invalida el listado y vuelve a usuarios al guardar', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const fixture = TestBed.createComponent(CrearUsuarioPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    fill(element, 'name', 'Luis');
    fill(element, 'email', 'luis@example.com');
    fill(element, 'password', '12345678');
    fill(element, 'role', 'MOZO');
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    await vi.waitFor(() =>
      requests.expectOne((r) => r.url.endsWith('/users') && r.method === 'POST').flush({ id: '1' }),
    );
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/admin/usuarios'));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['usuarios', 'list'] });
  });
});

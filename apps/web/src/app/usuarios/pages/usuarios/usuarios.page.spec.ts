import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query';
import { vi } from 'vitest';
import { UsuariosPage } from './usuarios.page';

describe('UsuariosPage', () => {
  let requests: HttpTestingController;
  const response = {
    items: [
      {
        id: '1',
        email: 'ana@example.com',
        role: 'MOZO',
        emailVerified: false,
        isActive: true,
        person: null,
      },
    ],
    page: 1,
    limit: 10,
    total: 11,
    totalPages: 2,
  };
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [UsuariosPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTanStackQuery(
          () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
        ),
      ],
    });
    requests = TestBed.inject(HttpTestingController);
  });
  afterEach(() => requests.verify());

  it('muestra datos ausentes y combina filtros reiniciando la página', async () => {
    const fixture = TestBed.createComponent(UsuariosPage);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Cargando datos');
    requests.expectOne((r) => r.url.endsWith('/users')).flush(response);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Sin nombre');
    });
    expect(fixture.nativeElement.textContent).toContain('Sin teléfono');
    expect(fixture.nativeElement.textContent).toContain('No verificado');
    fixture.nativeElement.querySelector('[aria-label="Página 2"]').click();
    fixture.detectChanges();
    await vi.waitFor(() =>
      requests.expectOne((r) => r.params.get('page') === '2').flush({ ...response, page: 2 }),
    );
    const search = fixture.nativeElement.querySelector('#buscar-usuario') as HTMLInputElement;
    search.value = 'Ana';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await vi.waitFor(() => {
      const req = requests.expectOne((r) => r.params.get('search') === 'Ana');
      expect(req.request.params.get('page')).toBe('1');
      req.flush(response);
    });
    const role = fixture.nativeElement.querySelector('#rol-usuario') as HTMLSelectElement;
    role.value = 'MOZO';
    role.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await vi.waitFor(() => {
      const req = requests.expectOne((r) => r.params.get('role') === 'MOZO');
      expect(req.request.params.get('search')).toBe('Ana');
      expect(req.request.params.get('page')).toBe('1');
      req.flush({ ...response, items: [] });
    });
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('No hay registros');
    });
  });

  it('muestra error y permite reintentar', async () => {
    const fixture = TestBed.createComponent(UsuariosPage);
    fixture.detectChanges();
    requests
      .expectOne((r) => r.url.endsWith('/users'))
      .flush({}, { status: 500, statusText: 'Error' });
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('No se pudieron cargar');
    });
    fixture.nativeElement.querySelector('button').click();
    await vi.waitFor(() =>
      requests
        .expectOne((r) => r.url.endsWith('/users'))
        .flush({ ...response, items: [], total: 0, totalPages: 0 }),
    );
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('No hay registros');
    });
  });

  it('confirma la desactivación y actualiza el estado del listado', async () => {
    const fixture = TestBed.createComponent(UsuariosPage);
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    dialog.showModal = vi.fn(() => dialog.setAttribute('open', ''));
    dialog.close = vi.fn(() => dialog.removeAttribute('open'));
    requests.expectOne((r) => r.url.endsWith('/users')).flush(response);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Activo');
    });
    fixture.nativeElement.querySelector('[aria-label="Desactivar ana@example.com"]').click();
    fixture.detectChanges();
    const buttons = dialog.querySelectorAll('button');
    buttons[0].click();
    fixture.detectChanges();
    requests.expectNone((r) => r.method === 'PATCH');
    fixture.nativeElement.querySelector('[aria-label="Desactivar ana@example.com"]').click();
    fixture.detectChanges();
    buttons[1].click();
    await vi.waitFor(() => {
      const req = requests.expectOne((r) => r.url.endsWith('/users/1/activity'));
      expect(req.request.body).toEqual({ isActive: false });
      req.flush({ id: '1', isActive: false });
    });
    await vi.waitFor(() =>
      requests
        .expectOne((r) => r.url.endsWith('/users'))
        .flush({
          ...response,
          items: [{ ...response.items[0], isActive: false }],
        }),
    );
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Inactivo');
    });
  });
});

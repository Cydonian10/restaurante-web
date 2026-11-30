import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query';
import { vi } from 'vitest';
import { AuthService } from '../../../auth/services/auth.service';
import { MesasZonasPage } from './mesas-zonas.page';

describe('plano de mesas y zonas', () => {
  let requests: HttpTestingController;
  let currentRole = 'ADMIN';
  beforeEach(() => {
    currentRole = 'ADMIN';
    TestBed.configureTestingModule({
      imports: [MesasZonasPage],
      providers: [
        { provide: AuthService, useValue: { user: () => ({ role: currentRole }) } },
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTanStackQuery(
          () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
        ),
      ],
    });
    requests = TestBed.inject(HttpTestingController);
  });
  afterEach(() => requests.verify());

  it('muestra zonas, coordenadas y detalle; cambia la selección de zona', async () => {
    const fixture = TestBed.createComponent(MesasZonasPage);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Cargando');
    requests
      .expectOne((r) => r.url.endsWith('/dining/zones'))
      .flush([
        {
          id: 'a',
          name: 'Salón',
          tables: [{ id: 'm', number: 2, capacity: 4, positionX: 140, positionY: 120 }],
        },
        { id: 'b', name: 'Terraza', tables: [] },
      ]);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[aria-label="Mesa 2, 4 personas"]')).toBeTruthy();
    });
    const mesa = fixture.nativeElement.querySelector(
      '[aria-label="Mesa 2, 4 personas"]',
    ) as HTMLButtonElement;
    expect(mesa.parentElement?.style.left).toBe('140px');
    expect(mesa.parentElement?.style.top).toBe('120px');
    mesa.click();
    fixture.detectChanges();
    await vi.waitFor(() => requests.expectOne((r) => r.url.endsWith('/dining/tables/m/session')).flush({ tableId: 'm', session: null }));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Capacidad: 4 personas');
    const tabs = fixture.nativeElement.querySelectorAll(
      '[role="tab"]',
    ) as NodeListOf<HTMLButtonElement>;
    tabs[1].click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Esta zona todavía no tiene mesas');
    expect(fixture.nativeElement.textContent).not.toContain('Capacidad: 4 personas');
  });

  it('permite reintentar tras un error y muestra la ausencia de zonas', async () => {
    const fixture = TestBed.createComponent(MesasZonasPage);
    fixture.detectChanges();
    requests
      .expectOne((r) => r.url.endsWith('/dining/zones'))
      .flush({}, { status: 500, statusText: 'Error' });
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('No se pudieron cargar');
    });
    fixture.nativeElement.querySelector('button').click();
    await vi.waitFor(() => requests.expectOne((r) => r.url.endsWith('/dining/zones')).flush([]));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Todavía no hay zonas');
    });
  });
  it('valida la zona y conserva el nombre ante un error de la API', async () => {
    const fixture = TestBed.createComponent(MesasZonasPage);
    fixture.detectChanges();
    requests.expectOne((r) => r.url.endsWith('/dining/zones')).flush([]);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Nueva zona');
    });
    const newButton = [...fixture.nativeElement.querySelectorAll('button')].find((b: any) =>
      b.textContent.includes('Nueva zona'),
    ) as HTMLButtonElement;
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.setAttribute('open', '');
      },
    });
    newButton.click();
    fixture.detectChanges();
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Ingresa el nombre');
    const input = fixture.nativeElement.querySelector('#zona-nombre') as HTMLInputElement;
    input.value = 'Terraza';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() =>
      requests
        .expectOne((r) => r.method === 'POST' && r.url.endsWith('/dining/zones'))
        .flush({ message: 'Zona duplicada' }, { status: 409, statusText: 'Conflict' }),
    );
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Zona duplicada');
    });
    expect(input.value).toBe('Terraza');
  });

  it('crea la mesa en la zona seleccionada', async () => {
    const fixture = TestBed.createComponent(MesasZonasPage);
    fixture.detectChanges();
    const zones = [
      { id: 'a', name: 'Salón', tables: [] },
      { id: 'b', name: 'Terraza', tables: [] },
    ];
    requests.expectOne((r) => r.url.endsWith('/dining/zones')).flush(zones);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelectorAll('[role="tab"]').length).toBe(2);
    });
    fixture.nativeElement.querySelectorAll('[role="tab"]')[1].click();
    fixture.detectChanges();
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.setAttribute('open', '');
      },
    });
    const button = [...fixture.nativeElement.querySelectorAll('button')].find((b: any) =>
      b.textContent.includes('Nueva mesa'),
    ) as HTMLButtonElement;
    button.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-modal').textContent).toContain('Terraza');
    for (const [id, value] of [
      ['mesa-numero', '3'],
      ['mesa-capacidad', '4'],
    ]) {
      const input = fixture.nativeElement.querySelector('#' + id) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    fixture.detectChanges();
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => {
      const req = requests.expectOne(
        (r) => r.method === 'POST' && r.url.endsWith('/dining/tables'),
      );
      expect(req.request.body).toEqual({ zoneId: 'b', number: 3, capacity: 4 });
      req.flush({});
    });
    await vi.waitFor(() =>
      requests.expectOne((r) => r.method === 'GET' && r.url.endsWith('/dining/zones')).flush(zones),
    );
  });

  it('guarda la posición y revierte el arrastre si falla la API', async () => {
    const fixture = TestBed.createComponent(MesasZonasPage);
    fixture.detectChanges();
    const table = { id: 'm', zoneId: 'a', number: 1, capacity: 4, positionX: 20, positionY: 20 };
    requests
      .expectOne((r) => r.url.endsWith('/dining/zones'))
      .flush([{ id: 'a', name: 'Salón', tables: [table] }]);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[aria-label="Arrastrar mesa 1"]')).toBeTruthy();
    });
    const reset = vi.fn();
    const event = { source: { getFreeDragPosition: () => ({ x: 30.4, y: 40.7 }), reset } };
    const pending = (fixture.componentInstance as any).moveTable(event, table);
    await vi.waitFor(() => {
      const req = requests.expectOne(
        (r) => r.method === 'PATCH' && r.url.endsWith('/dining/tables/m'),
      );
      expect(req.request.body).toEqual({ positionX: 50, positionY: 61 });
      req.flush({}, { status: 500, statusText: 'Error' });
    });
    await pending;
    expect(reset).toHaveBeenCalledOnce();
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('[aria-label="Mesa 1, 4 personas"]').parentElement.style
        .left,
    ).toBe('20px');
  });
  it('refleja la posición guardada al actualizar la consulta', async () => {
    const fixture = TestBed.createComponent(MesasZonasPage);
    fixture.detectChanges();
    const table = { id: 'm', zoneId: 'a', number: 1, capacity: 4, positionX: 20, positionY: 20 };
    const response = [{ id: 'a', name: 'Salón', tables: [table] }];
    requests.expectOne((r) => r.url.endsWith('/dining/zones')).flush(response);
    await vi.waitFor(() => { fixture.detectChanges(); expect(fixture.nativeElement.querySelector('[aria-label="Arrastrar mesa 1"]')).toBeTruthy(); });
    const reset = vi.fn();
    const pending = (fixture.componentInstance as any).moveTable({ source: { getFreeDragPosition: () => ({ x: 50, y: 30 }), reset } }, table);
    await vi.waitFor(() => requests.expectOne((r) => r.method === 'PATCH' && r.url.endsWith('/dining/tables/m')).flush({}));
    await vi.waitFor(() => requests.expectOne((r) => r.method === 'GET' && r.url.endsWith('/dining/zones')).flush([{ ...response[0], tables: [{ ...table, positionX: 70, positionY: 50 }] }]));
    await pending;
    await vi.waitFor(() => { fixture.detectChanges(); expect(fixture.nativeElement.querySelector('[aria-label="Mesa 1, 4 personas"]').parentElement.style.left).toBe('70px'); });
    expect(reset).toHaveBeenCalledOnce();
  });

  it.each([{ role: 'ADMIN', allowed: true }, { role: 'MOZO', allowed: true }, { role: 'COCINA', allowed: false }])('muestra la acción de pedido según el rol $role', async ({ role, allowed }) => {
    currentRole = role;
    const fixture = TestBed.createComponent(MesasZonasPage); fixture.detectChanges();
    requests.expectOne(r => r.url.endsWith('/dining/zones')).flush([{ id: 'a', name: 'Salón', tables: [{ id: 'm', number: 1, capacity: 4, positionX: 20, positionY: 20 }] }]);
    await vi.waitFor(() => { fixture.detectChanges(); expect(fixture.nativeElement.querySelector('[aria-label="Mesa 1, 4 personas"]')).toBeTruthy(); });
    fixture.nativeElement.querySelector('[aria-label="Mesa 1, 4 personas"]').click(); fixture.detectChanges();
    requests.expectOne(r => r.url.endsWith('/dining/tables/m/session')).flush({ tableId: 'm', session: null });
    await vi.waitFor(() => { fixture.detectChanges(); expect(fixture.nativeElement.textContent.includes('Agregar pedido')).toBe(allowed); });
  });

});

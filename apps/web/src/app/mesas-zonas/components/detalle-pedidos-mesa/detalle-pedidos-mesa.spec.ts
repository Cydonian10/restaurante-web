import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query';
import { vi } from 'vitest';
import { DetallePedidosMesa } from './detalle-pedidos-mesa';

describe('detalle de pedidos por mesa', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [DetallePedidosMesa], providers: [provideHttpClient(), provideHttpClientTesting(), provideTanStackQuery(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }))] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('muestra clientes separados, cantidades y totales provisionales', async () => {
    const f = TestBed.createComponent(DetallePedidosMesa); f.componentRef.setInput('mesaId', 'm1'); f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Cargando pedidos');
    const item = { id: 'i', productId: 'p', productName: 'Lomo', unitPrice: '20.00', status: 'PENDING' };
    http.expectOne((r) => r.url.endsWith('/dining/tables/m1/session')).flush({ tableId: 'm1', session: { customers: [
      { id: 'c1', sequence: 1, name: 'Ana', total: '40.00', orders: [{ id: 'o1', items: [item, { ...item, id: 'i2' }] }] },
      { id: 'c2', sequence: 2, name: null, total: '0.00', orders: [] },
    ] } });
    await vi.waitFor(() => { f.detectChanges(); expect(f.nativeElement.querySelectorAll('details').length).toBe(2); });
    const details = f.nativeElement.querySelectorAll('details');
    expect(details[0].textContent).toContain('Ana'); expect(details[0].textContent).toContain('40.00');
    expect(details[0].textContent).toContain('2 × Lomo'); expect(details[1].textContent).toContain('Cliente #2');
  });
  it('cambia de mesa y permite reintentar un error', async () => {
    const f = TestBed.createComponent(DetallePedidosMesa); f.componentRef.setInput('mesaId', 'a'); f.detectChanges();
    http.expectOne((r) => r.url.endsWith('/dining/tables/a/session')).flush({ tableId: 'a', session: null });
    await vi.waitFor(() => { f.detectChanges(); expect(f.nativeElement.textContent).toContain('Esta mesa no tiene pedidos activos'); });
    f.componentRef.setInput('mesaId', 'b'); f.detectChanges();
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/dining/tables/b/session')).flush({}, {status: 500, statusText: 'Error'}));
    await vi.waitFor(() => { f.detectChanges(); expect(f.nativeElement.textContent).toContain('No se pudieron cargar'); });
    f.nativeElement.querySelector('button').click();
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/dining/tables/b/session')).flush({ tableId: 'b', session: null }));
    await vi.waitFor(() => { f.detectChanges(); expect(f.nativeElement.textContent).toContain('Esta mesa no tiene pedidos activos'); });
  });
});

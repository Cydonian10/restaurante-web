import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query';
import { vi } from 'vitest';
import { NuevoPedido } from './nuevo-pedido';

describe('NuevoPedido', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value() { this.setAttribute('open', ''); } });
    TestBed.configureTestingModule({ imports: [NuevoPedido], providers: [provideHttpClient(), provideHttpClientTesting(), provideTanStackQuery(() => new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } }))] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('conserva selección tras error y envía opciones distintas por menú', async () => {
    const fixture = TestBed.createComponent(NuevoPedido);
    fixture.componentRef.setInput('mesaId', 'mesa'); fixture.componentRef.setInput('mesaNumero', 2); fixture.detectChanges();
    http.expectOne(r => r.url.endsWith('/dining/tables/mesa/session')).flush({ tableId: 'mesa', session: { customers: [{ id: 'cliente', sequence: 1, name: 'Ana' }] } });
    await vi.waitFor(() => http.expectOne(r => r.url.endsWith('/order-catalog-snapshots')).flush({ id: 'snapshot', products: [
      { id: 'menu', nombre: 'Menú', tipo: 'MENU', precio: '12.00' },
      { id: 'extra', nombre: 'Sopa', tipo: 'EXTRA', precio: '0.00' },
      { id: 'bebida', nombre: 'Agua', tipo: 'BEBIDA_MENU', precio: '0.00' },
    ] }));
    await vi.waitFor(() => { fixture.detectChanges(); expect(fixture.nativeElement.querySelectorAll('[role=tab]').length).toBeGreaterThan(0); });
    const tab = [...fixture.nativeElement.querySelectorAll('[role=tab]')].find((el: any) => el.textContent.includes('Menú')) as HTMLButtonElement; tab.click(); fixture.detectChanges();
    const cliente = fixture.nativeElement.querySelector('#pedido-cliente') as HTMLSelectElement;
    cliente.value = 'cliente'; cliente.dispatchEvent(new Event('change'));
    fixture.nativeElement.querySelector('[aria-label="Agregar Menú"]').click(); fixture.nativeElement.querySelector('[aria-label="Agregar Menú"]').click(); fixture.detectChanges();
    const extra = fixture.nativeElement.querySelector('#extra-menu-0') as HTMLSelectElement;
    extra.value = 'extra'; extra.dispatchEvent(new Event('change'));
    const bebida = fixture.nativeElement.querySelector('#bebida-menu-1') as HTMLSelectElement;
    bebida.value = 'bebida'; bebida.dispatchEvent(new Event('change')); fixture.detectChanges();
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => { const req = http.expectOne(r => r.url.endsWith('/dining/tables/mesa/orders')); expect(req.request.body).toEqual({ snapshotId: 'snapshot', customerId: 'cliente', items: [{ productId: 'menu', quantity: 2, selections: [{ extraProductId: 'extra' }, { drinkProductId: 'bebida' }] }] }); req.flush({ message: 'Agotado' }, { status: 409, statusText: 'Conflict' }); });
    await vi.waitFor(() => { fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Agotado'); });
    expect(fixture.nativeElement.querySelector('[aria-label="Cantidad de Menú"]').textContent).toContain('2');
    expect(extra.value).toBe('extra'); expect(bebida.value).toBe('bebida');
  });
  it('registra pedido y actualiza consultas al guardar', async () => {
    const fixture = TestBed.createComponent(NuevoPedido);
    fixture.componentRef.setInput('mesaId', 'mesa'); fixture.componentRef.setInput('mesaNumero', 2);
    const closed = vi.fn(); fixture.componentInstance.closed.subscribe(closed);
    const invalidate = vi.spyOn(TestBed.inject(QueryClient), 'invalidateQueries');
    fixture.detectChanges();
    http.expectOne(r => r.url.endsWith('/dining/tables/mesa/session')).flush({ tableId: 'mesa', session: null });
    await vi.waitFor(() => http.expectOne(r => r.url.endsWith('/order-catalog-snapshots')).flush({ id: 'snap', products: [{ id: 'plato', nombre: 'Arroz', tipo: 'PLATO_FONDO', precio: '9.00' }] }));
    await vi.waitFor(() => { fixture.detectChanges(); expect(fixture.nativeElement.querySelector('[aria-label="Agregar Arroz"]')).toBeTruthy(); });
    fixture.nativeElement.querySelector('[aria-label="Agregar Arroz"]').click(); fixture.detectChanges();
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => { const req = http.expectOne(r => r.url.endsWith('/dining/tables/mesa/orders')); expect(req.request.body).toEqual({ snapshotId: 'snap', items: [{ productId: 'plato', quantity: 1 }] }); req.flush({}); });
    await vi.waitFor(() => http.expectOne(r => r.method === 'GET' && r.url.endsWith('/dining/tables/mesa/session')).flush({ tableId: 'mesa', session: null }));
    await vi.waitFor(() => expect(closed).toHaveBeenCalledOnce());
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['pedidos-mesa'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['mesas-zonas'] });
  });

});

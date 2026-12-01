import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query';
import { vi } from 'vitest';
import { AuthService } from '../../../auth/services/auth.service';
import { DetallePedidosMesa } from './detalle-pedidos-mesa';

const unidad = (id: string, status: string) => ({
  id, orderId: 'o1', productId: 'p', productName: `Plato ${id}`, unitPrice: '20.00', status,
  deliveredAt: status === 'DELIVERED' ? '2026-11-30T12:00:00Z' : null,
  cancellationReason: status === 'CANCELLED' ? 'Sin disponibilidad' : null,
  cancelledAt: status === 'CANCELLED' ? '2026-11-30T12:00:00Z' : null,
  cancelledByUserId: status === 'CANCELLED' ? 'u1' : null,
  createdAt: '2026-11-30T11:00:00Z', updatedAt: '2026-11-30T12:00:00Z',
});

const detalle = (items: ReturnType<typeof unidad>[], total = '40.00') => ({
  tableId: 'm1', session: { id: 's1', customers: [
    { id: 'c1', sequence: 1, name: 'Ana', total, orders: [{ id: 'o1', items }] },
  ] },
});

describe('detalle de pedidos por mesa', () => {
  let http: HttpTestingController;
  let role: string;
  beforeAll(() => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value(this: HTMLDialogElement) { this.open = true; },
    });
  });
  afterAll(() => { delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>).showModal; });
  beforeEach(() => {
    role = 'ADMIN';
    TestBed.configureTestingModule({ imports: [DetallePedidosMesa], providers: [{ provide: AuthService, useValue: { user: () => ({ role }) } }, provideHttpClient(), provideHttpClientTesting(), provideTanStackQuery(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }))] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  const boton = (root: HTMLElement, texto: string) => [...root.querySelectorAll('button')]
    .find((button) => button.textContent?.trim() === texto)!;

  async function cargar(items: ReturnType<typeof unidad>[]) {
    const fixture = TestBed.createComponent(DetallePedidosMesa);
    fixture.componentRef.setInput('mesaId', 'm1');
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/dining/tables/m1/session')).flush(detalle(items)));
    await fixture.whenStable();
    return fixture;
  }

  it.each(['ADMIN', 'MOZO'])('%s abre el ticket del pago incluso al cerrar la atención', async (currentRole) => {
    role = currentRole;
    const fixture = TestBed.createComponent(DetallePedidosMesa);
    fixture.componentRef.setInput('mesaId', 'm1');
    const response = { tableId: 'm1', session: { id: 's1', customers: [{ id: 'c1', sequence: 1, name: 'Ana', displayName: 'Ana', total: '20.00', payableAmount: '20.00', paymentStatus: 'READY', payment: null, orders: [{ id: 'o1', items: [unidad('i1', 'DELIVERED')] }] }] } };
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/dining/tables/m1/session')).flush(response));
    await fixture.whenStable();
    boton(fixture.nativeElement, 'Registrar pago').click();
    await fixture.whenStable();
    (fixture.nativeElement.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/customers/c1/payment')).flush({ customerId: 'c1', paymentId: 'p1', amount: '20.00', method: 'CASH', paidAt: '2026-12-01T18:00:00Z', resolvedWithoutPayment: false }));
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/payments/p1/ticket')).flush(new Blob(['error']), { status: 500, statusText: 'Error' }));
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/dining/tables/m1/session')).flush({ tableId: 'm1', session: null }));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('El pago ya fue registrado');
    expect(fixture.nativeElement.textContent).toContain('Reintentar');
  });

  it.each(['ADMIN', 'MOZO'])('%s puede entregar únicamente las unidades listas', async (currentRole) => {
    role = currentRole;
    const fixture = await cargar([unidad('i1', 'PENDING'), unidad('i2', 'READY'), unidad('i3', 'DELIVERED')]);
    expect(fixture.nativeElement.querySelectorAll('[aria-label*="como entregado"]')).toHaveLength(1);
    const entregar = fixture.nativeElement.querySelector('[aria-label="Marcar Plato i2 como entregado"]') as HTMLButtonElement;
    entregar.click();
    await vi.waitFor(() => {
      const req = http.expectOne((r) => r.url.endsWith('/kitchen/items/i2/status'));
      expect(req.request.body).toEqual({ status: 'DELIVERED' });
      req.flush(unidad('i2', 'DELIVERED'));
    });
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/dining/tables/m1/session')).flush(detalle([unidad('i1', 'PENDING'), unidad('i2', 'DELIVERED'), unidad('i3', 'DELIVERED')])));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('[aria-label*="como entregado"]')).toHaveLength(0);
  });

  it('oculta las acciones de entrega y anulación a COCINA', async () => {
    role = 'COCINA';
    const fixture = await cargar([unidad('i1', 'PENDING'), unidad('i2', 'READY')]);
    expect(fixture.nativeElement.querySelector('[aria-label*="como entregado"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('input[type="checkbox"]')).toBeNull();
    expect(boton(fixture.nativeElement, 'Anular pedido')).toBeUndefined();
  });

  it('selecciona solo pendientes, exige motivo y conserva las anuladas sin sumarlas al total', async () => {
    const fixture = await cargar([unidad('i1', 'PENDING'), unidad('i2', 'READY')]);
    const seleccion = fixture.nativeElement.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(fixture.nativeElement.querySelectorAll('input[type="checkbox"]')).toHaveLength(1);
    expect(boton(fixture.nativeElement, 'Anular seleccionadas')).toBeUndefined();
    (seleccion.closest('label')!.querySelector('span') as HTMLElement).click();
    await fixture.whenStable();
    expect(seleccion.checked).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('1 unidad seleccionada');
    boton(fixture.nativeElement, 'Anular seleccionadas').click();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('dialog')?.open).toBe(true);
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Ingresa un motivo de anulación');
    http.expectNone((r) => r.method === 'POST');
    const motivo = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
    motivo.value = '  Cliente cambió de pedido  ';
    motivo.dispatchEvent(new Event('input'));
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => {
      const req = http.expectOne((r) => r.url.endsWith('/orders/o1/cancellations'));
      expect(req.request.body).toEqual({ reason: 'Cliente cambió de pedido', itemIds: ['i1'] });
      req.flush({ cancelledItemIds: ['i1'], notCancelled: [] });
    });
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/dining/tables/m1/session')).flush(detalle([unidad('i1', 'CANCELLED'), unidad('i2', 'READY')], '20.00')));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Anulado');
    expect(fixture.nativeElement.textContent).toContain('Plato i1');
    expect(fixture.nativeElement.textContent).toContain('S/ 20.00');
    expect(fixture.nativeElement.querySelectorAll('input[type="checkbox"]')).toHaveLength(0);
  });

  it('anula el pedido completo e informa las unidades que ya no estaban pendientes', async () => {
    const fixture = await cargar([unidad('i1', 'PENDING'), unidad('i2', 'PENDING')]);
    boton(fixture.nativeElement, 'Anular pedido').click();
    await fixture.whenStable();
    const motivo = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
    motivo.value = 'Cliente se retira'; motivo.dispatchEvent(new Event('input'));
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => {
      const req = http.expectOne((r) => r.url.endsWith('/orders/o1/cancellations'));
      expect(req.request.body).toEqual({ reason: 'Cliente se retira' });
      req.flush({ cancelledItemIds: ['i1'], notCancelled: [{ id: 'i2', status: 'IN_PREPARATION' }] });
    });
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/dining/tables/m1/session')).flush(detalle([unidad('i1', 'CANCELLED'), unidad('i2', 'IN_PREPARATION')], '20.00')));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('1 unidad(es) anulada(s)');
    expect(fixture.nativeElement.textContent).toContain('No se pudieron anular: Plato i2 (En preparación, i2)');
  });

  it('conserva el resultado confirmado, los estados y el total si falla la actualización posterior', async () => {
    const fixture = await cargar([unidad('i1', 'PENDING'), unidad('i2', 'PENDING')]);
    boton(fixture.nativeElement, 'Anular pedido').click();
    await fixture.whenStable();
    const motivo = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
    motivo.value = 'Cliente se retira'; motivo.dispatchEvent(new Event('input'));
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/orders/o1/cancellations')).flush({
      cancelledItemIds: ['i1'], notCancelled: [{ id: 'i2', status: 'IN_PREPARATION' }],
    }));
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/dining/tables/m1/session')).flush({}, { status: 500, statusText: 'Error' }));
    await fixture.whenStable();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Anulación registrada. No se pudo actualizar el detalle.');
    expect(text).toContain('1 unidad(es) anulada(s)');
    expect(text).toContain('Anulado');
    expect(text).toContain('Plato i1');
    expect(text).toContain('Cliente se retira');
    expect(text).toContain('En preparación');
    expect(text).toContain('S/ 20.00');
    expect(fixture.nativeElement.querySelector('input[type="checkbox"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[aria-label*="como entregado"]')).toBeNull();
  });

  it.each(['entrega', 'anulación'])('informa cuando tampoco puede actualizar el detalle tras un conflicto de %s', async (operacion) => {
    const fixture = await cargar([unidad('i1', operacion === 'entrega' ? 'READY' : 'PENDING')]);
    if (operacion === 'entrega') {
      fixture.nativeElement.querySelector('[aria-label*="como entregado"]').click();
    } else {
      boton(fixture.nativeElement, 'Anular pedido').click();
      await fixture.whenStable();
      const motivo = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
      motivo.value = 'Error de pedido'; motivo.dispatchEvent(new Event('input'));
      fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
    }
    await vi.waitFor(() => http.expectOne((r) => r.method !== 'GET').flush({}, { status: 409, statusText: 'Conflict' }));
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/dining/tables/m1/session')).flush({}, { status: 500, statusText: 'Error' }));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('La unidad cambió de estado. No se pudo actualizar el detalle.');
    expect(fixture.nativeElement.textContent).not.toContain('El detalle se actualizó.');
    expect(fixture.nativeElement.textContent).not.toContain('Anulación registrada.');
  });

  it.each(['entrega', 'anulación'])('actualiza el detalle y muestra el conflicto de %s', async (operacion) => {
    const fixture = await cargar([unidad('i1', operacion === 'entrega' ? 'READY' : 'PENDING')]);
    if (operacion === 'entrega') {
      fixture.nativeElement.querySelector('[aria-label*="como entregado"]').click();
    } else {
      boton(fixture.nativeElement, 'Anular pedido').click();
      await fixture.whenStable();
      const motivo = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
      motivo.value = 'Error de pedido'; motivo.dispatchEvent(new Event('input'));
      fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
    }
    await vi.waitFor(() => http.expectOne((r) => r.method !== 'GET').flush({ message: 'Estado cambió' }, { status: 409, statusText: 'Conflict' }));
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/dining/tables/m1/session')).flush(detalle([unidad('i1', 'IN_PREPARATION')], '20.00')));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('La unidad cambió de estado');
    expect(fixture.nativeElement.querySelector('[aria-label*="como entregado"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('input[type="checkbox"]')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('En preparación');
  });
  it('muestra clientes separados, cantidades y totales provisionales', async () => {
    role = 'COCINA';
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

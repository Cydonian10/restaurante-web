import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query';
import { vi } from 'vitest';
import { HistorialPagos } from './historial-pagos';

describe('HistorialPagos', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value() {} });
    TestBed.configureTestingModule({ imports: [HistorialPagos], providers: [provideHttpClient(), provideHttpClientTesting(), provideTanStackQuery(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }))] });
  });
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>).showModal;
  });
  it('shows payments and opens the corresponding ticket', async () => {
    const fixture = TestBed.createComponent(HistorialPagos);
    const http = TestBed.inject(HttpTestingController);
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/payments')).flush([{ id: 'p1', amount: '32.00', method: 'YAPE', paidAt: '2026-12-01T18:00:00Z', tableNumber: 4, customerName: 'Ana' }]));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Ana');
    expect(fixture.nativeElement.textContent).toContain('S/ 32.00');
    const button = [...fixture.nativeElement.querySelectorAll('button')].find((b: any) => b.textContent.trim() === 'Ver ticket') as HTMLButtonElement;
    button.click();
    await fixture.whenStable();
    http.expectOne((r) => r.url.endsWith('/payments/p1/ticket')).flush(new Blob(['error']), { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('no se pudo cargar el ticket');
  });
  it('shows an empty state', async () => {
    const fixture = TestBed.createComponent(HistorialPagos);
    const http = TestBed.inject(HttpTestingController);
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/payments')).flush([]));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Todavía no hay pagos registrados');
  });
  it('offers a retry on failure', async () => {
    const fixture = TestBed.createComponent(HistorialPagos);
    const http = TestBed.inject(HttpTestingController);
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/payments')).flush({}, { status: 500, statusText: 'Error' }));
    await vi.waitFor(() => expect(fixture.nativeElement.textContent).toContain('No se pudo cargar'));
    const button = [...fixture.nativeElement.querySelectorAll('button')].find((b: any) => b.textContent.trim() === 'Reintentar') as HTMLButtonElement;
    button.click();
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/payments')).flush([]));
    await vi.waitFor(() => expect(fixture.nativeElement.textContent).toContain('Todavía no hay pagos registrados'));
  });
});

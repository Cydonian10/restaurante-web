import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DashboardPage } from './dashboard.page';

describe('DashboardPage', () => {
  it('carga el resumen y permite recuperarse de un error al actualizar', async () => {
    TestBed.configureTestingModule({
      imports: [DashboardPage],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(DashboardPage);
    const http = TestBed.inject(HttpTestingController);
    const url = 'http://localhost:3000/api/v1/dashboard/summary';
    const ranking = 'http://localhost:3000/api/v1/dashboard/top-products';
    const emptyRanking = { period: 'WEEK', startDate: '2026-11-30', endDate: '2026-12-06', items: [] };
    fixture.detectChanges();
    await vi.waitFor(() => http.expectOne((req) => req.url === ranking && req.params.get('period') === 'WEEK').flush(emptyRanking));
    await vi.waitFor(() => http.expectOne(url).flush({
      tables: { free: 2, occupied: 3 }, activeProducts: 7,
      orders: { pending: 4, deliveredToday: 5 }, salesCollectedToday: '125.50',
    }));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('S/ 125.50');
      expect(fixture.nativeElement.textContent).toContain('Libres');
    });
    fixture.nativeElement.querySelector('button').click();
    await vi.waitFor(() => http.expectOne((req) => req.url === ranking).flush(emptyRanking));
    await vi.waitFor(() => http.expectOne(url).flush('Error', { status: 500, statusText: 'Error' }));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('No se pudo');
    });
    fixture.nativeElement.querySelector('button').click();
    await vi.waitFor(() => http.expectOne((req) => req.url === ranking).flush(emptyRanking));
    await vi.waitFor(() => http.expectOne(url).flush({
      tables: { free: 1, occupied: 0 }, activeProducts: 0,
      orders: { pending: 0, deliveredToday: 0 }, salesCollectedToday: '0.00',
    }));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('S/ 0.00');
    });
    http.verify();
  });

  it('conserva el periodo al actualizar y permite recuperar el ranking', async () => {
    TestBed.configureTestingModule({ imports: [DashboardPage], providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(DashboardPage);
    const http = TestBed.inject(HttpTestingController);
    const summary = 'http://localhost:3000/api/v1/dashboard/summary';
    const ranking = 'http://localhost:3000/api/v1/dashboard/top-products';
    const summaryData = { tables: { free: 0, occupied: 0 }, activeProducts: 0, orders: { pending: 0, deliveredToday: 0 }, salesCollectedToday: '0.00' };
    const empty = { period: 'MONTH', startDate: '2026-12-01', endDate: '2026-12-31', items: [] };
    fixture.detectChanges();
    await vi.waitFor(() => http.expectOne(summary).flush(summaryData));
    await vi.waitFor(() => http.expectOne((r) => r.url === ranking).flush({ ...empty, period: 'WEEK' }));
    fixture.detectChanges();
    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    select.value = 'MONTH';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await vi.waitFor(() => http.expectOne((r) => r.url === ranking && r.params.get('period') === 'MONTH').flush('Error', { status: 500, statusText: 'Error' }));
    await vi.waitFor(() => { fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('No se pudieron cargar los platos'); });
    fixture.nativeElement.querySelector('button').click();
    await vi.waitFor(() => http.expectOne(summary).flush(summaryData));
    await vi.waitFor(() => http.expectOne((r) => r.url === ranking && r.params.get('period') === 'MONTH').flush(empty));
    await vi.waitFor(() => { fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('No hay platos entregados'); });
    expect(select.value).toBe('MONTH');
    http.verify();
  });
});

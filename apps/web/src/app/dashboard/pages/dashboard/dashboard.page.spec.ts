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
    fixture.detectChanges();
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
    await vi.waitFor(() => http.expectOne(url).flush('Error', { status: 500, statusText: 'Error' }));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('No se pudo');
    });
    fixture.nativeElement.querySelector('button').click();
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
});

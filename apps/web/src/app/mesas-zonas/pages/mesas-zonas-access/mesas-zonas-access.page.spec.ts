import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';
import { AuthService } from '../../../auth/services/auth.service';
import { MesasZonasPage } from '../mesas-zonas/mesas-zonas.page';
import { MesasZonasAccessPage } from './mesas-zonas-access.page';

@Component({ selector: 'app-mesas-zonas-page', template: 'Mesas y zonas' })
class StubMesasZonasPage {}

describe('acceso a mesas y zonas', () => {
  const loading = signal(false);
  const error = signal<unknown>(null);
  const user = signal<{ role: string } | undefined>(undefined);
  const reload = vi.fn();

  beforeEach(() => {
    loading.set(false);
    error.set(null);
    user.set(undefined);
    reload.mockClear();
    TestBed.overrideComponent(MesasZonasAccessPage, {
      remove: { imports: [MesasZonasPage] },
      add: { imports: [StubMesasZonasPage] },
    });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'mesas-zonas', component: MesasZonasAccessPage }]),
        { provide: AuthService, useValue: { profile: { isLoading: loading, error, reload }, user } },
      ],
    });
  });

  it.each(['ADMIN', 'MOZO', 'COCINA'])('permite consultar a %s', async (role) => {
    user.set({ role });
    const harness = await RouterTestingHarness.create('/mesas-zonas');
    expect(harness.routeNativeElement?.textContent).toContain('Mesas y zonas');
    expect(harness.routeNativeElement?.textContent).not.toContain('Acceso denegado');
  });

  it.each(['CLIENTE', 'ATENCION'])('deniega la URL directa a %s', async (role) => {
    user.set({ role });
    const harness = await RouterTestingHarness.create('/mesas-zonas');
    expect(harness.routeNativeElement?.textContent).toContain('Acceso denegado');
  });

  it('espera el perfil y permite reintentar cuando falla', async () => {
    loading.set(true);
    const harness = await RouterTestingHarness.create('/mesas-zonas');
    expect(harness.routeNativeElement?.textContent).toContain('Comprobando acceso');
    loading.set(false);
    error.set(new Error('fallo'));
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('No se pudo comprobar');
    (harness.routeNativeElement?.querySelector('button') as HTMLButtonElement).click();
    expect(reload).toHaveBeenCalledOnce();
  });
});

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MesasZonasPage } from '../mesas-zonas/mesas-zonas.page';
import { AuthService } from '../../../auth/services/auth.service';

export function puedeConsultarMesas(role: string | undefined): boolean {
  return role === 'ADMIN' || role === 'MOZO' || role === 'COCINA';
}

@Component({
  selector: 'app-mesas-zonas-access',
  imports: [RouterLink, MesasZonasPage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (auth.profile.isLoading()) {
      <p role="status">Comprobando acceso…</p>
    } @else if (auth.profile.error()) {
      <div role="alert">No se pudo comprobar tu acceso.</div>
      <button type="button" class="mt-2 text-primary underline" (click)="auth.profile.reload()">
        Reintentar
      </button>
    } @else if (puedeConsultarMesas(auth.user()?.role)) {
      <app-mesas-zonas-page />
    } @else {
      <h1 class="text-2xl font-semibold">Acceso denegado</h1>
      <p class="mt-2">No tienes permisos para consultar mesas y zonas.</p>
      <a class="mt-4 inline-block text-primary underline" routerLink="/admin">Volver al panel</a>
    }
  `,
})
export class MesasZonasAccessPage {
  protected readonly auth = inject(AuthService);
  protected readonly puedeConsultarMesas = puedeConsultarMesas;
}

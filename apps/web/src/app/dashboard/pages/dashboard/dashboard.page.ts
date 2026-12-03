import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Button } from '../../../shared/components/button/button';
import { Dashboard } from '../../services/dashboard';

@Component({
  selector: 'app-dashboard-page',
  imports: [Button],
  providers: [Dashboard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="mx-auto max-w-7xl">
      <header class="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 class="text-2xl font-semibold sm:text-3xl">Dashboard operativo</h1>
          <p class="mt-2 text-sm text-base-content/70">Resumen de la operación del restaurante</p>
        </div>
        <button appButton type="button" [disabled]="dashboard.summary.isLoading()" (click)="dashboard.summary.reload()">
          Actualizar
        </button>
      </header>

      @if (dashboard.summary.isLoading()) {
        <p role="status" class="text-base-content/70">Cargando resumen…</p>
      } @else if (dashboard.summary.error()) {
        <div role="alert" class="rounded-xl border border-error/40 bg-error/10 p-4">
          <p>No se pudo cargar el resumen. Intenta actualizar nuevamente.</p>
        </div>
      } @else if (dashboard.summary.value(); as summary) {
        <section aria-label="Resumen operativo" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <article class="rounded-xl border border-base-300 bg-base-200 p-5">
            <h2 class="text-sm font-medium text-base-content/70">Mesas</h2>
            <div class="mt-4 flex gap-8">
              <p><span class="block text-3xl font-semibold tabular-nums">{{ summary.tables.free }}</span><span class="text-sm text-base-content/70">Libres</span></p>
              <p><span class="block text-3xl font-semibold tabular-nums">{{ summary.tables.occupied }}</span><span class="text-sm text-base-content/70">Ocupadas</span></p>
            </div>
          </article>
          <article class="rounded-xl border border-base-300 bg-base-200 p-5">
            <h2 class="text-sm font-medium text-base-content/70">Productos activos</h2>
            <p class="mt-4 text-3xl font-semibold tabular-nums">{{ summary.activeProducts }}</p>
          </article>
          <article class="rounded-xl border border-base-300 bg-base-200 p-5">
            <h2 class="text-sm font-medium text-base-content/70">Pedidos pendientes</h2>
            <p class="mt-4 text-3xl font-semibold tabular-nums">{{ summary.orders.pending }}</p>
          </article>
          <article class="rounded-xl border border-base-300 bg-base-200 p-5">
            <h2 class="text-sm font-medium text-base-content/70">Pedidos entregados hoy</h2>
            <p class="mt-4 text-3xl font-semibold tabular-nums">{{ summary.orders.deliveredToday }}</p>
          </article>
          <article class="rounded-xl border border-base-300 bg-base-200 p-5">
            <h2 class="text-sm font-medium text-base-content/70">Ventas cobradas hoy</h2>
            <p class="mt-4 text-3xl font-semibold tabular-nums">S/ {{ summary.salesCollectedToday }}</p>
          </article>
        </section>
      }
    </main>
  `,
})
export class DashboardPage {
  protected readonly dashboard = inject(Dashboard);
}

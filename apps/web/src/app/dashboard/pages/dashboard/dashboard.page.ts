import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Button } from '../../../shared/components/button/button';
import { Dashboard } from '../../services/dashboard';
import { TopProductsChart } from './top-products-chart';
import type { DashboardProductPeriod } from '@restaurante/contracts';

@Component({
  selector: 'app-dashboard-page',
  imports: [Button, TopProductsChart],
  providers: [Dashboard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="mx-auto max-w-7xl">
      <header class="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 class="text-2xl font-semibold sm:text-3xl">Dashboard operativo</h1>
          <p class="mt-2 text-sm text-base-content/70">Resumen de la operación del restaurante</p>
        </div>
        <button appButton type="button" [disabled]="dashboard.summary.isLoading() || dashboard.topProducts.isLoading()" (click)="dashboard.refresh()">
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
      <section aria-labelledby="top-products-title" class="mt-8 rounded-xl border border-base-300 bg-base-200 p-5">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <h2 id="top-products-title" class="text-xl font-semibold">Platos más vendidos</h2>
          <label class="flex items-center gap-2 text-sm">
            Periodo
            <select class="rounded-lg border border-base-300 bg-base-100 px-3 py-2" [value]="dashboard.period()" (change)="changePeriod($event)">
              <option value="WEEK">Semana</option>
              <option value="MONTH">Mes</option>
              <option value="YEAR">Año</option>
            </select>
          </label>
        </div>
        @if (dashboard.topProducts.isLoading()) {
          <p role="status" class="mt-6 text-base-content/70">Cargando platos…</p>
        } @else if (dashboard.topProducts.error()) {
          <p role="alert" class="mt-6 text-error">No se pudieron cargar los platos. Intenta actualizar nuevamente.</p>
        } @else if (dashboard.topProducts.value(); as ranking) {
          <p class="mt-2 text-sm text-base-content/70">Del {{ ranking.startDate }} al {{ ranking.endDate }} · Unidades entregadas</p>
          @if (ranking.items.length === 0) {
            <p class="mt-6 text-base-content/70">No hay platos entregados en este periodo.</p>
          } @else {
            <div class="mt-5"><app-top-products-chart [items]="ranking.items" /></div>
          }
        }
      </section>
    </main>
  `,
})
export class DashboardPage {
  protected readonly dashboard = inject(Dashboard);
  protected changePeriod(event: Event): void {
    this.dashboard.period.set((event.target as HTMLSelectElement).value as DashboardProductPeriod);
  }
}

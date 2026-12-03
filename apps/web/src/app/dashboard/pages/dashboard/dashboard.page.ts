import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LucideChartBar, LucideCircleCheck, LucideClipboardList, LucideLayoutGrid, LucideRefreshCw, LucideUtensils, LucideWallet } from '@lucide/angular';
import { Button } from '../../../shared/components/button/button';
import { Dashboard } from '../../services/dashboard';
import { TopProductsChart } from './top-products-chart';
import type { DashboardProductPeriod } from '@restaurante/contracts';

@Component({
  selector: 'app-dashboard-page',
  imports: [Button, TopProductsChart, LucideChartBar, LucideCircleCheck, LucideClipboardList, LucideLayoutGrid, LucideRefreshCw, LucideUtensils, LucideWallet],
  providers: [Dashboard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="mx-auto max-w-7xl">
      <header class="mb-8 flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 class="text-3xl font-semibold tracking-tight sm:text-4xl">Dashboard operativo</h1>
          <p class="mt-2 text-sm text-base-content/70 sm:text-base">Un vistazo a la operación de tu restaurante</p>
        </div>
        <button appButton type="button" [disabled]="dashboard.summary.isLoading() || dashboard.topProducts.isLoading()" (click)="dashboard.refresh()">
          <svg lucideRefreshCw class="size-4" aria-hidden="true"></svg> Actualizar
        </button>
      </header>

      @if (dashboard.summary.isLoading()) {
        <div role="status" class="rounded-2xl border border-base-300 bg-base-200 p-6 text-sm text-base-content/70">Cargando resumen…</div>
      } @else if (dashboard.summary.error()) {
        <div role="alert" class="rounded-2xl border border-error/40 bg-error/10 p-5">
          <p>No se pudo cargar el resumen. Intenta actualizar nuevamente.</p>
        </div>
      } @else if (dashboard.summary.value(); as summary) {
        <section aria-label="Resumen operativo" class="grid grid-cols-3 gap-3">
          <article class="col-span-2 rounded-xl border border-base-300 bg-base-200 p-4">
            <div class="flex items-center gap-3">
              <span class="flex size-9 items-center justify-center rounded-lg bg-secondary/15 text-secondary"><svg lucideLayoutGrid class="size-4" aria-hidden="true"></svg></span>
              <div><h2 class="font-semibold">Mesas</h2><p class="text-sm text-base-content/60">Estado actual del salón</p></div>
            </div>
            <div class="mt-4 grid grid-cols-2 divide-x divide-base-300">
              <p><span class="block text-2xl font-semibold tracking-tight tabular-nums">{{ summary.tables.free }}</span><span class="mt-1 flex items-center gap-2 text-sm text-base-content/70"><span class="size-2 rounded-full bg-success"></span>Libres</span></p>
              <p class="pl-6"><span class="block text-2xl font-semibold tracking-tight tabular-nums">{{ summary.tables.occupied }}</span><span class="mt-1 flex items-center gap-2 text-sm text-base-content/70"><span class="size-2 rounded-full bg-warning"></span>Ocupadas</span></p>
            </div>
          </article>
          <article class="rounded-xl border border-base-300 bg-base-200 p-4">
            <span class="flex size-9 items-center justify-center rounded-lg bg-secondary/15 text-secondary"><svg lucideUtensils class="size-4" aria-hidden="true"></svg></span>
            <p class="mt-4 text-2xl font-semibold tracking-tight tabular-nums">{{ summary.activeProducts }}</p>
            <h2 class="mt-1 text-sm text-base-content/70">Productos activos</h2>
          </article>
          <article class="rounded-xl border border-base-300 bg-base-200 p-4">
            <span class="flex size-9 items-center justify-center rounded-lg bg-warning/15 text-warning"><svg lucideClipboardList class="size-4" aria-hidden="true"></svg></span>
            <p class="mt-4 text-2xl font-semibold tracking-tight tabular-nums">{{ summary.orders.pending }}</p>
            <h2 class="mt-1 text-sm text-base-content/70">Pedidos pendientes</h2>
          </article>
          <article class="rounded-xl border border-base-300 bg-base-200 p-4">
            <span class="flex size-9 items-center justify-center rounded-lg bg-success/15 text-success"><svg lucideCircleCheck class="size-4" aria-hidden="true"></svg></span>
            <p class="mt-4 text-2xl font-semibold tracking-tight tabular-nums">{{ summary.orders.deliveredToday }}</p>
            <h2 class="mt-1 text-sm text-base-content/70">Pedidos entregados hoy</h2>
          </article>
          <article class="rounded-xl border border-base-300 bg-base-200 p-4">
            <span class="flex size-9 items-center justify-center rounded-lg bg-secondary/15 text-secondary"><svg lucideWallet class="size-4" aria-hidden="true"></svg></span>
            <p class="mt-4 text-2xl font-semibold tracking-tight tabular-nums">S/ {{ summary.salesCollectedToday }}</p>
            <h2 class="mt-1 text-sm text-base-content/70">Ventas cobradas hoy</h2>
          </article>
        </section>
      }

      <section aria-labelledby="top-products-title" class="mt-6 rounded-2xl border border-base-300 bg-base-200 p-5 sm:p-6">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div class="flex items-center gap-3">
            <span class="flex size-11 items-center justify-center rounded-xl bg-secondary/15 text-secondary"><svg lucideChartBar class="size-5" aria-hidden="true"></svg></span>
            <div><h2 id="top-products-title" class="text-lg font-semibold">Platos más vendidos</h2><p class="text-sm text-base-content/60">Unidades entregadas</p></div>
          </div>
          <label class="flex items-center gap-2 text-sm text-base-content/70">
            Periodo
            <select class="rounded-lg border border-base-300 bg-base-100 px-3 py-2 text-base-content focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary" [value]="dashboard.period()" (change)="changePeriod($event)">
              <option value="WEEK">Semana</option>
              <option value="MONTH">Mes</option>
              <option value="YEAR">Año</option>
            </select>
          </label>
        </div>
        @if (dashboard.topProducts.isLoading()) {
          <p role="status" class="mt-6 rounded-xl bg-base-100 p-4 text-sm text-base-content/70">Cargando platos…</p>
        } @else if (dashboard.topProducts.error()) {
          <p role="alert" class="mt-6 rounded-xl bg-error/10 p-4 text-sm text-error">No se pudieron cargar los platos. Intenta actualizar nuevamente.</p>
        } @else if (dashboard.topProducts.value(); as ranking) {
          <p class="mt-5 text-sm text-base-content/70">Del {{ ranking.startDate }} al {{ ranking.endDate }}</p>
          @if (ranking.items.length === 0) {
            <p class="mt-4 rounded-xl bg-base-100 p-6 text-center text-sm text-base-content/70">No hay platos entregados en este periodo.</p>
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

import { ChangeDetectionStrategy, Component, effect, ElementRef, inject, input, viewChild, DestroyRef } from '@angular/core';
import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js';
import type { DashboardTopProductDto } from '@restaurante/contracts';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

@Component({
  selector: 'app-top-products-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative" [style.height.px]="height()">
      <canvas #canvas role="img" aria-label="Gráfico de unidades entregadas por producto"></canvas>
    </div>
    <ul class="sr-only" aria-label="Datos del gráfico">
      @for (item of items(); track item.productId) {
        <li>{{ item.productName }}: {{ item.deliveredUnits }} unidades</li>
      }
    </ul>
  `,
})
export class TopProductsChart {
  readonly items = input.required<DashboardTopProductDto[]>();
  protected readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  protected height(): number { return Math.max(180, this.items().length * 42 + 40); }
  private chart?: Chart;

  constructor() {
    effect(() => {
      const canvas = this.canvas()?.nativeElement;
      const items = this.items();
      if (!canvas) return;
      this.chart?.destroy();
      this.chart = new Chart(canvas, {
        type: 'bar',
        data: {
          labels: items.map((item) => item.productName),
          datasets: [{ data: items.map((item) => item.deliveredUnits), backgroundColor: '#8992f5', borderRadius: 4 }],
        },
        options: {
          indexAxis: 'y', responsive: true, maintainAspectRatio: false,
          scales: {
            x: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: 'rgba(128,128,128,0.2)' } },
            y: { grid: { display: false } },
          },
        },
      });
    });
    inject(DestroyRef).onDestroy(() => this.chart?.destroy());
  }
}

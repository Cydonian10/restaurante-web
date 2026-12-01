import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { Button } from '@shared/components/button/button';
import { Modal } from '@shared/components/modal/modal';
import { PedidosMesaService } from '../../services/pedidos-mesa.service';
import { VistaTicket } from '../vista-ticket/vista-ticket';

@Component({
  selector: 'app-historial-pagos',
  imports: [Button, Modal, DatePipe, VistaTicket],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-modal title="Historial de pagos" (closed)="closed.emit()">
      <p class="mb-4 text-sm text-base-content/60">Consulta los pagos registrados y vuelve a imprimir sus tickets.</p>
      @if (query.isPending()) {
        <p role="status">Cargando pagos…</p>
      } @else if (query.isError()) {
        <p role="alert" class="text-error">No se pudo cargar el historial de pagos.</p>
        <button appButton type="button" class="mt-3" (click)="query.refetch()">Reintentar</button>
      } @else if (!query.data()?.length) {
        <p class="rounded-xl bg-base-content/5 p-5 text-center text-sm">Todavía no hay pagos registrados.</p>
      } @else {
        <ul class="space-y-3">
          @for (pago of query.data(); track pago.id) {
            <li class="rounded-xl border border-base-content/10 bg-base-100 p-4">
              <div class="flex items-start justify-between gap-3">
                <div>
                  <p class="font-semibold">{{ pago.customerName }}</p>
                  <p class="mt-1 text-sm text-base-content/60">Mesa {{ pago.tableNumber }} · {{ pago.paidAt | date:'dd/MM/yyyy, HH:mm':'-0500' }}</p>
                </div>
                <p class="font-semibold tabular-nums">S/ {{ pago.amount }}</p>
              </div>
              <div class="mt-3 flex items-center justify-between gap-3">
                <span class="text-sm text-base-content/60">{{ pago.method === 'CASH' ? 'Efectivo' : 'Yape' }}</span>
                <button appButton type="button" variant="soft" size="sm" (click)="ticketId.set(pago.id)">Ver ticket</button>
              </div>
            </li>
          }
        </ul>
      }
    </app-modal>
    @if (ticketId(); as id) {
      <app-vista-ticket [paymentId]="id" (closed)="ticketId.set(null)" />
    }
  `,
})
export class HistorialPagos {
  readonly closed = output<void>();
  private readonly service = inject(PedidosMesaService);
  protected readonly query = injectQuery(() => this.service.historialPagos());
  protected readonly ticketId = signal<string | null>(null);
}

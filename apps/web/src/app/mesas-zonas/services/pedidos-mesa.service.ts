import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { mutationOptions, queryOptions } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { PaymentHistoryItemDto } from '@restaurante/contracts';
import {
  DatosNuevoPedido,
  DatosAnulacion,
  DatosPagoCliente,
  DetalleAtencionMesa,
  InstantaneaCatalogo,
  PedidoCreado,
  ResultadoAnulacion,
  ResultadoPagoCliente,
  UnidadPedido,
} from '../interfaces/pedidos-mesa';

@Injectable({ providedIn: 'root' })
export class PedidosMesaService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.api.replace(/\/$/, '');

  detalle(mesaId: string) {
    return queryOptions({
      queryKey: ['pedidos-mesa', 'atencion', mesaId] as const,
      queryFn: () =>
        lastValueFrom(
          this.http.get<DetalleAtencionMesa>(`${this.api}/dining/tables/${mesaId}/session`),
        ),
    });
  }

  crearInstantanea() {
    return mutationOptions({
      mutationFn: () =>
        lastValueFrom(
          this.http.post<InstantaneaCatalogo>(`${this.api}/order-catalog-snapshots`, {}),
        ),
    });
  }

  crearPedido() {
    return mutationOptions({
      mutationFn: ({ mesaId, data }: { mesaId: string; data: DatosNuevoPedido }) =>
        lastValueFrom(
          this.http.post<PedidoCreado>(`${this.api}/dining/tables/${mesaId}/orders`, data),
        ),
    });
  }

  entregarUnidad() {
    return mutationOptions({
      mutationFn: (id: string) =>
        lastValueFrom(
          this.http.patch<UnidadPedido>(`${this.api}/kitchen/items/${id}/status`, {
            status: 'DELIVERED',
          }),
        ),
    });
  }

  anularUnidades() {
    return mutationOptions({
      mutationFn: ({ orderId, data }: { orderId: string; data: DatosAnulacion }) =>
        lastValueFrom(
          this.http.post<ResultadoAnulacion>(`${this.api}/orders/${orderId}/cancellations`, data),
        ),
    });
  }

  pagarCuenta() {
    return mutationOptions({
      mutationFn: ({ sessionId, customerId, data }: {
        sessionId: string;
        customerId: string;
        data: DatosPagoCliente;
      }) => lastValueFrom(
        this.http.post<ResultadoPagoCliente>(
          `${this.api}/table-sessions/${sessionId}/customers/${customerId}/payment`,
          data,
        ),
      ),
    });
  }

  obtenerTicket(paymentId: string) {
    return this.http.get(`${this.api}/payments/${paymentId}/ticket`, { responseType: 'blob' });
  }

  historialPagos() {
    return queryOptions({
      queryKey: ['historial-pagos'] as const,
      queryFn: () => lastValueFrom(this.http.get<PaymentHistoryItemDto[]>(`${this.api}/payments`)),
    });
  }
}

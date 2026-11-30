import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { Button } from '@shared/components/button/button';
import { Modal } from '@shared/components/modal/modal';
import { AuthService } from '../../../auth/services/auth.service';
import { DetalleAtencionMesa, EstadoUnidadPedido, UnidadPedido } from '../../interfaces/pedidos-mesa';
import { PedidosMesaService } from '../../services/pedidos-mesa.service';

interface GrupoUnidad {
  key: string;
  nombre: string;
  cantidad: number;
  estado: EstadoUnidadPedido;
  unidadId?: string;
  motivo?: string | null;
}

@Component({
  selector: 'app-detalle-pedidos-mesa',
  imports: [Button, Modal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './detalle-pedidos-mesa.html',
})
export class DetallePedidosMesa {
  readonly mesaId = input.required<string>();
  private readonly service = inject(PedidosMesaService);
  private readonly auth = inject(AuthService);
  private readonly client = inject(QueryClient);
  private readonly entregarMutation = injectMutation(() => this.service.entregarUnidad());
  private readonly anularMutation = injectMutation(() => this.service.anularUnidades());
  protected readonly query = injectQuery(() => this.service.detalle(this.mesaId()));
  protected readonly entregando = signal<ReadonlySet<string>>(new Set());
  protected readonly errorEntrega = signal('');
  protected readonly puedeGestionar = () => ['ADMIN', 'MOZO'].includes(this.auth.user()?.role ?? '');
  protected readonly seleccionadas = signal<ReadonlySet<string>>(new Set());
  protected readonly anulacion = signal<{ mesaId: string; pedidoId: string; itemIds?: string[] } | null>(null);
  protected readonly motivo = signal('');
  protected readonly anulando = signal(false);
  protected readonly mensajeAnulacion = signal('');
  protected readonly errorAnulacion = signal('');
  protected readonly estados: Record<EstadoUnidadPedido, string> = {
    PENDING: 'Pendiente',
    IN_PREPARATION: 'En preparación',
    READY: 'Listo',
    DELIVERED: 'Entregado',
    CANCELLED: 'Anulado',
  };

  protected agrupar(unidades: UnidadPedido[]): GrupoUnidad[] {
    const grupos = new Map<string, GrupoUnidad>();
    for (const unidad of unidades) {
      const individual = unidad.status === 'READY' || (unidad.status === 'PENDING' && this.puedeGestionar());
      const key = JSON.stringify([individual ? unidad.id : null,
        unidad.productId, unidad.unitPrice, unidad.status, unidad.cancellationReason,
        unidad.menuSelection?.extraProductId ?? null, unidad.menuSelection?.drinkProductId ?? null]);
      const grupo = grupos.get(key);
      if (grupo) grupo.cantidad++;
      else grupos.set(key, { key, nombre: unidad.productName, cantidad: 1, estado: unidad.status,
        unidadId: individual ? unidad.id : undefined, motivo: unidad.cancellationReason });
    }
    return [...grupos.values()];
  }

  protected async entregar(id: string): Promise<void> {
    if (!this.puedeGestionar() || this.entregando().has(id)) return;
    const mesaId = this.mesaId();
    this.entregando.update((ids) => new Set(ids).add(id));
    this.errorEntrega.set('');
    try {
      const unidad = await this.entregarMutation.mutateAsync(id);
      this.client.setQueryData<DetalleAtencionMesa>(
        ['pedidos-mesa', 'atencion', mesaId],
        (detalle) => {
          if (!detalle?.session) return detalle;
          return {
            ...detalle,
            session: {
              ...detalle.session,
              customers: detalle.session.customers.map((cliente) => ({
                ...cliente,
                orders: cliente.orders.map((pedido) => ({
                  ...pedido,
                  items: pedido.items.map((item) =>
                    item.id === id ? { ...item, ...unidad } : item,
                  ),
                })),
              })),
            },
          };
        },
      );
      if (this.mesaId() === mesaId) {
        const resultado = await this.query.refetch();
        if (resultado.isError) this.errorEntrega.set('Entrega registrada. No se pudo actualizar el detalle.');
      }
    } catch (error) {
      const mensaje = error instanceof HttpErrorResponse && error.status === 409
        ? 'La unidad cambió de estado.'
        : 'No se pudo registrar la entrega.';
      if (this.mesaId() === mesaId) {
        const actualizacion = await this.query.refetch();
        this.errorEntrega.set(`${mensaje} ${actualizacion.isError ? 'No se pudo actualizar el detalle.' : 'El detalle se actualizó.'}`);
      }
    } finally {
      this.entregando.update((ids) => {
        const siguientes = new Set(ids);
        siguientes.delete(id);
        return siguientes;
      });
    }
  }

  protected seleccionar(id: string, checked: boolean): void {
    this.seleccionadas.update((actuales) => {
      const siguientes = new Set(actuales);
      if (checked) siguientes.add(id);
      else siguientes.delete(id);
      return siguientes;
    });
  }

  protected seleccionDelPedido(items: UnidadPedido[]): string[] {
    return items.filter((item) => item.status === 'PENDING' && this.seleccionadas().has(item.id)).map((item) => item.id);
  }

  protected tienePendientes(items: UnidadPedido[]): boolean {
    return items.some((item) => item.status === 'PENDING');
  }

  protected iniciarAnulacion(pedidoId: string, itemIds?: string[]): void {
    if (!this.puedeGestionar() || this.anulando() || (itemIds && !itemIds.length)) return;
    this.anulacion.set({ mesaId: this.mesaId(), pedidoId, itemIds });
    this.motivo.set('');
    this.errorAnulacion.set('');
    this.mensajeAnulacion.set('');
  }

  protected async confirmarAnulacion(): Promise<void> {
    const objetivo = this.anulacion();
    const reason = this.motivo().trim();
    if (!this.puedeGestionar() || !objetivo || objetivo.mesaId !== this.mesaId() || this.anulando()) return;
    if (!reason) {
      this.errorAnulacion.set('Ingresa un motivo de anulación.');
      return;
    }
    const mesaId = this.mesaId();
    const detalle = this.query.data();
    this.anulando.set(true);
    this.errorAnulacion.set('');
    try {
      const resultado = await this.anularMutation.mutateAsync({
        orderId: objetivo.pedidoId,
        data: { reason, ...(objetivo.itemIds ? { itemIds: objetivo.itemIds } : {}) },
      });
      const nombres = new Map(detalle?.session?.customers.flatMap((cliente) =>
        cliente.orders.flatMap((pedido) => pedido.items.map((item) => [item.id, item.productName] as const)),
      ));
      const rechazadas = resultado.notCancelled.map((item) =>
        `${nombres.get(item.id) ?? item.id} (${this.estados[item.status]}, ${item.id})`,
      );
      this.actualizarAnuladas(mesaId, resultado.cancelledItemIds, resultado.notCancelled, reason);
      this.seleccionadas.set(new Set());
      this.anulacion.set(null);
      if (this.mesaId() === mesaId) {
        this.mensajeAnulacion.set(`${resultado.cancelledItemIds.length} unidad(es) anulada(s).${rechazadas.length ? ` No se pudieron anular: ${rechazadas.join('; ')}.` : ''}`);
        const actualizacion = await this.query.refetch();
        if (actualizacion.isError) this.errorAnulacion.set('Anulación registrada. No se pudo actualizar el detalle.');
      }
    } catch (error) {
      if (this.mesaId() === mesaId) {
        const mensaje = error instanceof HttpErrorResponse && error.status === 409
          ? 'La unidad cambió de estado.'
          : 'No se pudo registrar la anulación.';
        const actualizacion = await this.query.refetch();
        this.errorAnulacion.set(`${mensaje} ${actualizacion.isError ? 'No se pudo actualizar el detalle.' : 'El detalle se actualizó.'}`);
      }
    } finally {
      this.anulando.set(false);
    }
  }

  private actualizarAnuladas(
    mesaId: string,
    ids: string[],
    noAnuladas: { id: string; status: EstadoUnidadPedido }[],
    reason: string,
  ): void {
    const anuladas = new Set(ids);
    const estadosActuales = new Map(noAnuladas.map(({ id, status }) => [id, status]));
    this.client.setQueryData<DetalleAtencionMesa>(['pedidos-mesa', 'atencion', mesaId], (detalle) => {
      if (!detalle?.session) return detalle;
      return { ...detalle, session: { ...detalle.session, customers: detalle.session.customers.map((cliente) => {
        const orders = cliente.orders.map((pedido) => ({ ...pedido, items: pedido.items.map((item) =>
          anuladas.has(item.id)
            ? { ...item, status: 'CANCELLED' as const, cancellationReason: reason }
            : { ...item, status: estadosActuales.get(item.id) ?? item.status },
        ) }));
        const cents = orders.flatMap((pedido) => pedido.items).filter((item) => item.status !== 'CANCELLED')
          .reduce((total, item) => {
            const [entero, decimal = ''] = item.unitPrice.split('.');
            return total + BigInt(entero) * 100n + BigInt(decimal.padEnd(2, '0'));
          }, 0n);
        return { ...cliente, orders, total: `${cents / 100n}.${(cents % 100n).toString().padStart(2, '0')}` };
      }) } };
    });
  }
}

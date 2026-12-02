import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { Button } from '@shared/components/button/button';
import { Modal } from '@shared/components/modal/modal';
import { Textarea } from '@shared/components/textarea/textarea';
import { Checkbox } from '@shared/components/checkbox/checkbox';
import { Select } from '@shared/components/select/select';
import { AuthService } from '../../../auth/services/auth.service';
import { ClienteAtencion, DetalleAtencionMesa, EstadoUnidadPedido, UnidadPedido } from '../../interfaces/pedidos-mesa';
import { PedidosMesaService } from '../../services/pedidos-mesa.service';
import { VistaTicket } from '../vista-ticket/vista-ticket';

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
  imports: [Button, Checkbox, Modal, Select, Textarea, VistaTicket],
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
  private readonly pagarMutation = injectMutation(() => this.service.pagarCuenta());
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
  protected readonly pagoCliente = signal<string | null>(null);
  protected readonly clienteSeleccionadoPago = computed(() => this.clienteEnPago());
  protected readonly metodoPago = signal<'CASH' | 'YAPE'>('CASH');
  protected readonly mediosPago = [
    { value: 'CASH', label: 'Efectivo' },
    { value: 'YAPE', label: 'Yape' },
  ];
  protected cambiarMedioPago(value: string): void {
    if (value === 'CASH' || value === 'YAPE') this.metodoPago.set(value);
  }
  protected readonly pagando = signal(false);
  protected readonly errorPago = signal('');
  protected readonly mensajePago = signal('');
  protected readonly ticketPagoId = signal<string | null>(null);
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
              })).map((cliente) => this.actualizarResumenCuenta(cliente)),
            },
          };
        },
      );
      if (this.mesaId() === mesaId) {
        const resultado = await this.query.refetch();
        if (resultado.isError) this.errorEntrega.set('Entrega registrada. No se pudo actualizar el detalle.');
        if (resultado.data?.session === null)
          await this.client.invalidateQueries({ queryKey: ['mesas-zonas'] });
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
        if (actualizacion.data?.session === null)
          await this.client.invalidateQueries({ queryKey: ['mesas-zonas'] });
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
        return this.actualizarResumenCuenta({ ...cliente, orders });
      }) } };
    });
  }

  protected abrirPago(clienteId: string): void {
    if (!this.puedeGestionar() || this.pagando()) return;
    this.errorPago.set('');
    this.mensajePago.set('');
    this.metodoPago.set('CASH');
    this.pagoCliente.set(clienteId);
  }

  protected clienteEnPago(): ClienteAtencion | null {
    const id = this.pagoCliente();
    return this.query.data()?.session?.customers.find((cliente) => cliente.id === id) ?? null;
  }

  protected async confirmarPago(): Promise<void> {
    const cliente = this.clienteEnPago();
    const session = this.query.data()?.session;
    if (!this.puedeGestionar() || !cliente || !session || this.pagando()) return;
    const mesaId = this.mesaId();
    this.pagando.set(true);
    this.errorPago.set('');
    this.mensajePago.set('');
    try {
      const resultado = await this.pagarMutation.mutateAsync({
        sessionId: session.id,
        customerId: cliente.id,
        data: { method: this.metodoPago() },
      });
      this.pagoCliente.set(null);
      this.mensajePago.set(resultado.resolvedWithoutPayment
        ? `${cliente.displayName} quedó resuelto sin pago.`
        : `Pago de S/ ${resultado.amount} registrado para ${cliente.displayName}.`);
      if (resultado.paymentId) this.ticketPagoId.set(resultado.paymentId);
      void this.client.invalidateQueries({ queryKey: ['historial-pagos'] });
      await this.client.invalidateQueries({ queryKey: ['mesas-zonas'] });
      if (this.mesaId() === mesaId) {
        const actualizacion = await this.query.refetch();
        if (actualizacion.isError)
          this.errorPago.set('Pago registrado. No se pudo actualizar el detalle.');
        else if (actualizacion.data?.session === null)
          this.mensajePago.set('Pago registrado. La atención se cerró y la mesa quedó libre.');
      }
    } catch (error) {
      const mensaje = error instanceof HttpErrorResponse && error.status === 409
        ? 'La cuenta cambió o todavía tiene productos pendientes.'
        : 'No se pudo registrar el pago.';
      if (this.mesaId() === mesaId) {
        const actualizacion = await this.query.refetch();
        this.errorPago.set(`${mensaje} ${actualizacion.isError ? 'No se pudo actualizar el detalle.' : 'El detalle se actualizó.'}`);
      }
    } finally {
      this.pagando.set(false);
    }
  }

  private actualizarResumenCuenta(cliente: ClienteAtencion): ClienteAtencion {
    const unidades = cliente.orders.flatMap((pedido) => pedido.items);
    const sumar = (items: UnidadPedido[]) => items.reduce((total, item) => {
      const [entero, decimal = ''] = item.unitPrice.split('.');
      return total + BigInt(entero) * 100n + BigInt(decimal.padEnd(2, '0'));
    }, 0n);
    const total = sumar(unidades.filter((item) => item.status !== 'CANCELLED'));
    const payable = sumar(unidades.filter((item) => item.status === 'DELIVERED'));
    const resuelto = unidades.every((item) => item.status === 'DELIVERED' || item.status === 'CANCELLED');
    return {
      ...cliente,
      total: `${total / 100n}.${(total % 100n).toString().padStart(2, '0')}`,
      payableAmount: `${payable / 100n}.${(payable % 100n).toString().padStart(2, '0')}`,
      paymentStatus: cliente.payment ? 'PAID' : !resuelto ? 'PENDING' : payable === 0n ? 'ZERO' : 'READY',
    };
  }
}

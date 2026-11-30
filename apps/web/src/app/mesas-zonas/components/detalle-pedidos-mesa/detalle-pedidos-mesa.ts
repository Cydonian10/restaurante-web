import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { Button } from '@shared/components/button/button';
import { AuthService } from '../../../auth/services/auth.service';
import { DetalleAtencionMesa, EstadoUnidadPedido, UnidadPedido } from '../../interfaces/pedidos-mesa';
import { PedidosMesaService } from '../../services/pedidos-mesa.service';

interface GrupoUnidad {
  key: string;
  nombre: string;
  cantidad: number;
  estado: EstadoUnidadPedido;
  unidadId?: string;
}

@Component({
  selector: 'app-detalle-pedidos-mesa',
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './detalle-pedidos-mesa.html',
})
export class DetallePedidosMesa {
  readonly mesaId = input.required<string>();
  private readonly service = inject(PedidosMesaService);
  private readonly auth = inject(AuthService);
  private readonly client = inject(QueryClient);
  private readonly entregarMutation = injectMutation(() => this.service.entregarUnidad());
  protected readonly query = injectQuery(() => this.service.detalle(this.mesaId()));
  protected readonly entregando = signal<ReadonlySet<string>>(new Set());
  protected readonly errorEntrega = signal('');
  protected readonly esMozo = () => this.auth.user()?.role === 'MOZO';
  protected readonly estados: Record<EstadoUnidadPedido, string> = {
    PENDING: 'Pendiente',
    IN_PREPARATION: 'En preparación',
    READY: 'Listo',
    DELIVERED: 'Entregado',
    CANCELLED: 'Cancelado',
  };

  protected agrupar(unidades: UnidadPedido[]): GrupoUnidad[] {
    const grupos = new Map<string, GrupoUnidad>();
    for (const unidad of unidades) {
      const key = JSON.stringify([unidad.status === 'READY' ? unidad.id : null,
        unidad.productId, unidad.unitPrice, unidad.status,
        unidad.menuSelection?.extraProductId ?? null, unidad.menuSelection?.drinkProductId ?? null]);
      const grupo = grupos.get(key);
      if (grupo) grupo.cantidad++;
      else grupos.set(key, { key, nombre: unidad.productName, cantidad: 1, estado: unidad.status,
        unidadId: unidad.status === 'READY' ? unidad.id : undefined });
    }
    return [...grupos.values()];
  }

  protected async entregar(id: string): Promise<void> {
    if (!this.esMozo() || this.entregando().has(id)) return;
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
    } catch {
      this.errorEntrega.set('No se pudo registrar la entrega. Actualiza el detalle e inténtalo de nuevo.');
    } finally {
      this.entregando.update((ids) => {
        const siguientes = new Set(ids);
        siguientes.delete(id);
        return siguientes;
      });
    }
  }
}

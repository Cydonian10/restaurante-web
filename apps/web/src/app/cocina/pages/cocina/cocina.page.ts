import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { EstadoUnidadPedido } from '../../../mesas-zonas/interfaces/pedidos-mesa';
import { UnidadCocina } from '../../interfaces/unidad-cocina';
import { CocinaService } from '../../services/cocina.service';

type EstadoCocina = Exclude<EstadoUnidadPedido, 'CANCELLED'>;

@Component({
  selector: 'app-cocina-page',
  imports: [CdkDrag, CdkDropList, CdkDropListGroup],
  providers: [CocinaService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cocina.page.html',
})
export class CocinaPage {
  protected readonly cocina = inject(CocinaService);
  protected readonly pendientes = signal<ReadonlySet<string>>(new Set());
  protected readonly errorMovimiento = signal('');
  protected readonly columnas: readonly { estado: EstadoCocina; titulo: string }[] = [
    { estado: 'PENDING', titulo: 'Pendiente' },
    { estado: 'IN_PREPARATION', titulo: 'En preparación' },
    { estado: 'READY', titulo: 'Listo para servir' },
    { estado: 'DELIVERED', titulo: 'Entregado' },
  ];

  protected readonly puedeEntrar = (drag: CdkDrag<UnidadCocina>, lista: CdkDropList<EstadoCocina>): boolean => {
    const origen = this.columnas.findIndex((columna) => columna.estado === drag.data.status);
    const destino = this.columnas.findIndex((columna) => columna.estado === lista.data);
    return origen >= 0 && destino === origen + 1 && !this.pendientes().has(drag.data.id);
  };

  constructor() {
    this.cocina.iniciar();
  }

  protected unidades(estado: EstadoCocina): UnidadCocina[] {
    return this.cocina.unidades().filter((unidad) => unidad.status === estado);
  }

  protected async soltar(evento: CdkDragDrop<EstadoCocina, EstadoCocina, UnidadCocina>): Promise<void> {
    const unidad = evento.item.data;
    if (evento.previousContainer === evento.container || !this.puedeEntrar(evento.item, evento.container)) return;
    this.errorMovimiento.set('');
    this.pendientes.update((ids) => new Set(ids).add(unidad.id));
    try {
      await this.cocina.avanzar(unidad, evento.container.data);
    } catch {
      this.errorMovimiento.set('No se pudo cambiar el estado del plato. Se actualizará el tablero.');
      void this.cocina.actualizar();
    } finally {
      this.pendientes.update((ids) => {
        const siguientes = new Set(ids);
        siguientes.delete(unidad.id);
        return siguientes;
      });
    }
  }
}

import { DatePipe } from '@angular/common';
import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { EstadoUnidadPedido } from '../../../mesas-zonas/interfaces/pedidos-mesa';
import { UnidadCocina } from '../../interfaces/unidad-cocina';
import { CocinaService } from '../../services/cocina.service';

type EstadoCocina = Exclude<EstadoUnidadPedido, 'CANCELLED'>;

@Component({
  selector: 'app-cocina-page',
  imports: [DatePipe, CdkDrag, CdkDropList, CdkDropListGroup],
  providers: [CocinaService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cocina.page.html',
  styleUrl: './cocina.page.css',
})
export class CocinaPage {
  protected readonly cocina = inject(CocinaService);
  protected readonly pendientes = signal<ReadonlySet<string>>(new Set());
  protected readonly arrastrando = signal<UnidadCocina | null>(null);
  protected readonly errorMovimiento = signal('');
  protected readonly columnas: readonly { estado: EstadoCocina; titulo: string; descripcion: string }[] = [
    { estado: 'PENDING', titulo: 'Pendiente', descripcion: 'Por comenzar' },
    { estado: 'IN_PREPARATION', titulo: 'En preparación', descripcion: 'En cocina' },
    { estado: 'READY', titulo: 'Listo para servir', descripcion: 'Esperando salida' },
    { estado: 'DELIVERED', titulo: 'Entregado', descripcion: 'Servicio completado' },
  ];
  protected readonly tipos: Record<string, string> = {
    PLATO_FONDO: 'Plato de fondo', BEBIDA: 'Bebida', EXTRA: 'Extra',
    POSTRE: 'Postre', MENU: 'Menú', BEBIDA_MENU: 'Bebida de menú',
  };

  protected readonly puedeEntrar = (drag: CdkDrag<UnidadCocina>, lista: CdkDropList<EstadoCocina>): boolean =>
    this.siguiente(drag.data.status) === lista.data && !this.pendientes().has(drag.data.id);

  constructor() { this.cocina.iniciar(); }

  protected unidades(estado: EstadoCocina): UnidadCocina[] {
    return this.cocina.unidades().filter((unidad) => unidad.status === estado);
  }

  protected siguiente(estado: EstadoUnidadPedido): EstadoCocina | undefined {
    if (estado === 'READY' || estado === 'DELIVERED') return undefined;
    const indice = this.columnas.findIndex((columna) => columna.estado === estado);
    return indice < 0 ? undefined : this.columnas[indice + 1]?.estado;
  }

  protected tituloSiguiente(estado: EstadoUnidadPedido): string {
    return this.columnas.find((columna) => columna.estado === this.siguiente(estado))?.titulo ?? '';
  }

  protected async soltar(evento: CdkDragDrop<EstadoCocina, EstadoCocina, UnidadCocina>): Promise<void> {
    if (evento.previousContainer !== evento.container && this.puedeEntrar(evento.item, evento.container)) {
      await this.avanzar(evento.item.data);
    }
  }

  protected async avanzar(unidad: UnidadCocina): Promise<void> {
    const destino = this.siguiente(unidad.status);
    if (!destino || this.pendientes().has(unidad.id)) return;
    this.errorMovimiento.set('');
    this.pendientes.update((ids) => new Set(ids).add(unidad.id));
    try {
      await this.cocina.avanzar(unidad, destino);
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

import { CdkDrag, CdkDragEnd, CdkDragHandle } from '@angular/cdk/drag-drop';
import { Mesa, Zona } from '../../interfaces/mesas-zonas';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  LucideArmchair,
  LucideLayoutGrid,
  LucideMousePointer2,
  LucidePlus,
  LucidePencil,
  LucideTrash2,
} from '@lucide/angular';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../../auth/services/auth.service';
import { ConfirmDialog } from '@shared/components/confirm-dialog/confirm-dialog';
import { AlertService } from '@shared/services/alert';
import { DatosFormulario, MesaZonaForm } from '../../components/mesa-zona-form/mesa-zona-form';
import { NuevoPedido } from '../../components/nuevo-pedido/nuevo-pedido';
import { DetallePedidosMesa } from '../../components/detalle-pedidos-mesa/detalle-pedidos-mesa';
import { Modal } from '../../../shared/components/modal/modal';
import { Button } from '@shared/components/button/button';
import { Card } from '@shared/components/card/card';
import { SectionHeader } from '@shared/components/section-header/section-header';
import { MesasZonasService } from '../../services/mesas-zonas.service';
import { HistorialPagos } from '../../components/historial-pagos/historial-pagos';

@Component({
  selector: 'app-mesas-zonas-page',
  imports: [
    DetallePedidosMesa,
    HistorialPagos,
    NuevoPedido,
    Modal,
    Button,
    CdkDrag,
    CdkDragHandle,
    Card,
    SectionHeader,
    ConfirmDialog,
    MesaZonaForm,
    LucideArmchair,
    LucideLayoutGrid,
    LucideMousePointer2,
    LucidePlus,
    LucidePencil,
    LucideTrash2,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mesas-zonas.page.html',
})
export class MesasZonasPage {
  private readonly service = inject(MesasZonasService);
  private readonly auth = inject(AuthService);
  private readonly client = inject(QueryClient);
  private readonly alerts = inject(AlertService);
  protected readonly isAdmin = computed(() => this.auth.user()?.role === 'ADMIN');
  protected readonly canCreateOrder = computed(() =>
    ['ADMIN', 'MOZO'].includes(this.auth.user()?.role ?? ''),
  );
  protected readonly orderOpen = signal(false);
  protected readonly historyOpen = signal(false);
  protected readonly formMode = signal<
    'crear-zona' | 'editar-zona' | 'crear-mesa' | 'editar-mesa' | null
  >(null);
  protected readonly formError = signal('');
  protected readonly saving = signal(false);
  protected readonly deleting = signal(false);
  protected readonly deleteKind = signal<'zona' | 'mesa' | null>(null);
  private readonly createZone = injectMutation(() => this.service.createZone());
  private readonly updateZone = injectMutation(() => this.service.updateZone());
  private readonly deleteZone = injectMutation(() => this.service.deleteZone());
  private readonly createTable = injectMutation(() => this.service.createTable());
  private readonly updateTable = injectMutation(() => this.service.updateTable());
  private readonly deleteTable = injectMutation(() => this.service.deleteTable());
  protected readonly movingIds = signal<ReadonlySet<string>>(new Set());
  protected async moveTable(event: CdkDragEnd, table: Mesa): Promise<void> {
    if (!this.isAdmin() || this.movingIds().has(table.id)) {
      event.source.reset();
      return;
    }
    const offset = event.source.getFreeDragPosition();
    const positionX = Math.max(0, Math.round(table.positionX + offset.x));
    const positionY = Math.max(0, Math.round(table.positionY + offset.y));
    if (positionX === table.positionX && positionY === table.positionY) {
      event.source.reset();
      return;
    }
    this.movingIds.update((ids) => new Set(ids).add(table.id));
    try {
      await this.updateTable.mutateAsync({ id: table.id, data: { positionX, positionY } });
      this.client.setQueryData<Zona[]>(['mesas-zonas', 'list'], (zones) =>
        zones?.map((zone) => ({
          ...zone,
          tables: zone.tables.map((item) =>
            item.id === table.id ? { ...item, positionX, positionY } : item,
          ),
        })),
      );
      event.source.reset();
      await this.client.invalidateQueries({ queryKey: ['mesas-zonas'] });
    } catch {
      event.source.reset();
      this.alerts.error('No se pudo guardar la posición de la mesa. Inténtalo de nuevo.');
    } finally {
      this.movingIds.update((ids) => {
        const next = new Set(ids);
        next.delete(table.id);
        return next;
      });
    }
  }
  protected openForm(mode: 'crear-zona' | 'editar-zona' | 'crear-mesa' | 'editar-mesa'): void {
    if (!this.isAdmin()) return;
    this.formError.set('');
    this.formMode.set(mode);
  }
  protected async saveForm(data: DatosFormulario): Promise<void> {
    const mode = this.formMode();
    if (!this.isAdmin() || !mode || this.saving()) return;
    this.saving.set(true);
    this.formError.set('');
    try {
      if (mode === 'crear-zona') await this.createZone.mutateAsync({ name: data.name });
      else if (mode === 'editar-zona' && this.zone())
        await this.updateZone.mutateAsync({ id: this.zone()!.id, data: { name: data.name } });
      else if (mode === 'crear-mesa')
        await this.createTable.mutateAsync({
          zoneId: data.zoneId,
          number: data.number,
          capacity: data.capacity,
        });
      else if (mode === 'editar-mesa' && this.table())
        await this.updateTable.mutateAsync({
          id: this.table()!.id,
          data: { number: data.number, capacity: data.capacity },
        });
      else return;
      this.formMode.set(null);
      await this.client.invalidateQueries({ queryKey: ['mesas-zonas'] });
      this.alerts.success('Cambios guardados correctamente.');
    } catch (error) {
      this.formError.set(
        this.errorMessage(error, 'No se pudieron guardar los cambios. Inténtalo de nuevo.'),
      );
    } finally {
      this.saving.set(false);
    }
  }
  protected async confirmDelete(): Promise<void> {
    const kind = this.deleteKind();
    if (!this.isAdmin() || !kind || this.deleting()) return;
    this.deleting.set(true);
    try {
      if (kind === 'zona' && this.zone()) await this.deleteZone.mutateAsync(this.zone()!.id);
      else if (kind === 'mesa' && this.table())
        await this.deleteTable.mutateAsync(this.table()!.id);
      else return;
      if (kind === 'zona') this.zoneId.set(null);
      this.tableId.set(null);
      this.deleteKind.set(null);
      await this.client.invalidateQueries({ queryKey: ['mesas-zonas'] });
      this.alerts.success('Se eliminó correctamente.');
    } catch (error) {
      this.deleteKind.set(null);
      this.alerts.error(this.errorMessage(error, 'No se pudo eliminar. Inténtalo de nuevo.'));
    } finally {
      this.deleting.set(false);
    }
  }
  private errorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string')
      return error.error.message;
    return fallback;
  }
  protected readonly query = injectQuery(() => this.service.list());
  protected readonly zoneId = signal<string | null>(null);
  protected readonly tableId = signal<string | null>(null);
  protected readonly zone = computed(() => {
    const zones = this.query.data() ?? [];
    return zones.find((zone) => zone.id === this.zoneId()) ?? zones[0] ?? null;
  });
  protected readonly table = computed(
    () => this.zone()?.tables.find((table) => table.id === this.tableId()) ?? null,
  );
  protected readonly planWidth = computed(() =>
    Math.max(860, ...(this.zone()?.tables.map((table) => table.positionX + 130) ?? [])),
  );
  protected readonly planHeight = computed(() =>
    Math.max(420, ...(this.zone()?.tables.map((table) => table.positionY + 120) ?? [])),
  );
  protected selectZone(id: string): void {
    this.zoneId.set(id);
    this.tableId.set(null);
  }
}

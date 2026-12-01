import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { form, FormField, maxLength } from '@angular/forms/signals';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { Button } from '@shared/components/button/button';
import { Input } from '@shared/components/input/input';
import { Modal } from '@shared/components/modal/modal';
import { Select } from '@shared/components/select/select';
import { AlertService } from '@shared/services/alert';
import { TipoProducto } from '../../../productos/interfaces/producto';
import { TIPOS_PRODUCTO } from '../../../productos/interfaces/tipos-producto';
import {
  DatosNuevoPedido,
  InstantaneaCatalogo,
  LineaNuevoPedido,
  ProductoInstantanea,
} from '../../interfaces/pedidos-mesa';
import { PedidosMesaService } from '../../services/pedidos-mesa.service';

type OpcionMenu = { extraProductId: string; drinkProductId: string };
type SeleccionProducto = { quantity: number; selections: OpcionMenu[] };

@Component({
  selector: 'app-nuevo-pedido',
  imports: [Button, Input, Modal, Select, FormField],
  templateUrl: './nuevo-pedido.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NuevoPedido implements OnInit {
  readonly mesaId = input.required<string>();
  readonly mesaNumero = input.required<number>();
  readonly closed = output<void>();
  private readonly service = inject(PedidosMesaService);
  private readonly client = inject(QueryClient);
  private readonly alerts = inject(AlertService);
  private readonly snapshotMutation = injectMutation(() => this.service.crearInstantanea());
  private readonly orderMutation = injectMutation(() => this.service.crearPedido());
  protected readonly detalle = injectQuery(() => this.service.detalle(this.mesaId()));
  protected readonly snapshot = signal<InstantaneaCatalogo | null>(null);
  protected readonly loading = signal(true);
  protected readonly snapshotError = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly attempted = signal(false);
  protected readonly category = signal<TipoProducto>('PLATO_FONDO');
  protected readonly seleccion = signal<Record<string, SeleccionProducto>>({});
  private readonly model = signal({ customerId: '', customerName: '' });
  protected readonly fields = form(this.model, (schema) => {
    maxLength(schema.customerName, 120, { message: 'Máximo 120 caracteres.' });
  });
  protected readonly categories = computed(() => {
    const available = new Set((this.snapshot()?.products ?? []).map((product) => product.tipo));
    return TIPOS_PRODUCTO.filter((type) => available.has(type.value));
  });
  protected readonly products = computed(() =>
    (this.snapshot()?.products ?? []).filter((product) => product.tipo === this.category()),
  );
  protected readonly customerOptions = computed(() =>
    (this.detalle.data()?.session?.customers ?? [])
      .filter((customer) => customer.paymentStatus !== 'PAID')
      .map((customer) => ({
        value: customer.id,
        label: `Cliente #${customer.sequence}${customer.name ? ` · ${customer.name}` : ''}`,
      })),
  );
  protected readonly hasPaidCustomers = computed(() =>
    (this.detalle.data()?.session?.customers ?? []).some((customer) => customer.paymentStatus === 'PAID'),
  );
  protected readonly extraOptions = computed(() => this.optionList('EXTRA'));
  protected readonly drinkOptions = computed(() => this.optionList('BEBIDA_MENU'));
  protected readonly totalItems = computed(() =>
    Object.values(this.seleccion()).reduce((sum, item) => sum + item.quantity, 0),
  );

  ngOnInit(): void {
    void this.loadSnapshot();
  }

  protected async loadSnapshot(): Promise<void> {
    if (this.loading() && this.snapshotError()) return;
    this.loading.set(true);
    this.snapshotError.set(false);
    try {
      const snapshot = await this.snapshotMutation.mutateAsync();
      this.snapshot.set(snapshot);
      const categories = TIPOS_PRODUCTO.filter((type) =>
        snapshot.products.some((product) => product.tipo === type.value),
      );
      if (!categories.some((type) => type.value === this.category()) && categories[0])
        this.category.set(categories[0].value);
    } catch {
      this.snapshotError.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  private optionList(type: TipoProducto): { value: string; label: string }[] {
    return (this.snapshot()?.products ?? [])
      .filter((product) => product.tipo === type)
      .map((product) => ({ value: product.id, label: product.nombre }));
  }
  protected quantity(product: ProductoInstantanea): number {
    return this.seleccion()[product.id]?.quantity ?? 0;
  }
  protected menuOptions(product: ProductoInstantanea): OpcionMenu[] {
    return this.seleccion()[product.id]?.selections ?? [];
  }
  protected changeQuantity(product: ProductoInstantanea, delta: number): void {
    if (this.saving()) return;
    this.seleccion.update((items) => {
      const previous = items[product.id] ?? { quantity: 0, selections: [] };
      const quantity = Math.max(0, previous.quantity + delta);
      const selections = previous.selections.slice(0, quantity);
      if (product.tipo === 'MENU')
        while (selections.length < quantity)
          selections.push({ extraProductId: '', drinkProductId: '' });
      return { ...items, [product.id]: { quantity, selections } };
    });
  }
  protected setOption(
    productId: string,
    index: number,
    field: keyof OpcionMenu,
    value: string,
  ): void {
    this.seleccion.update((items) => ({
      ...items,
      [productId]: {
        ...items[productId],
        selections: items[productId].selections.map((option, i) =>
          i === index ? { ...option, [field]: value } : option,
        ),
      },
    }));
  }
  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.attempted.set(true);
    const snapshot = this.snapshot();
    if (
      !snapshot ||
      this.fields().invalid() ||
      !this.totalItems() ||
      this.saving() ||
      this.detalle.isPending() ||
      this.detalle.isError()
    )
      return;
    const value = this.model();
    const items: LineaNuevoPedido[] = snapshot.products.flatMap((product) => {
      const selected = this.seleccion()[product.id];
      if (!selected?.quantity) return [];
      const selections =
        product.tipo === 'MENU'
          ? selected.selections.map((choice) => ({
              ...(choice.extraProductId ? { extraProductId: choice.extraProductId } : {}),
              ...(choice.drinkProductId ? { drinkProductId: choice.drinkProductId } : {}),
            }))
          : undefined;
      return [
        {
          productId: product.id,
          quantity: selected.quantity,
          ...(selections ? { selections } : {}),
        },
      ];
    });
    const data: DatosNuevoPedido = {
      snapshotId: snapshot.id,
      ...(value.customerId
        ? { customerId: value.customerId }
        : value.customerName.trim()
          ? { customerName: value.customerName.trim() }
          : {}),
      items,
    };
    this.saving.set(true);
    this.error.set('');
    try {
      await this.orderMutation.mutateAsync({ mesaId: this.mesaId(), data });
      await Promise.all([
        this.client.invalidateQueries({ queryKey: ['pedidos-mesa'] }),
        this.client.invalidateQueries({ queryKey: ['mesas-zonas'] }),
      ]);
      this.alerts.success('Pedido registrado correctamente.');
      this.closed.emit();
    } catch (error) {
      this.error.set(
        error instanceof HttpErrorResponse && typeof error.error?.message === 'string'
          ? error.error.message
          : 'No se pudo registrar el pedido. Inténtalo de nuevo.',
      );
    } finally {
      this.saving.set(false);
    }
  }
}

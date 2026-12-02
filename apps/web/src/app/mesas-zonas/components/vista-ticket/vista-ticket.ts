import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Button } from '@shared/components/button/button';
import { Modal } from '@shared/components/modal/modal';
import { PedidosMesaService } from '../../services/pedidos-mesa.service';

@Component({
  selector: 'app-vista-ticket',
  imports: [Button, Modal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-modal title="Ticket de pago" (closed)="closed.emit()">
      @if (pagoReciente()) { <p class="mb-4 rounded-xl bg-success/10 px-4 py-3 text-sm font-medium text-success" role="status">Pago registrado correctamente.</p> }
      @if (loading()) {
        <p role="status">Cargando ticket…</p>
      } @else if (error()) {
        <p role="alert" class="text-sm text-error">El pago ya fue registrado, pero no se pudo cargar el ticket.</p>
        <button appButton type="button" class="mt-3" (click)="retry.update(n => n + 1)">Reintentar</button>
      } @else if (url(); as pdfUrl) {
        <div class="overflow-hidden rounded-2xl border border-base-content/10 bg-base-300">
          <div class="flex items-center justify-between gap-3 border-b border-base-content/10 px-4 py-3">
            <div>
              <p class="text-sm font-semibold">Vista previa</p>
              <p class="mt-0.5 text-xs text-base-content/60">Ticket de venta interna</p>
            </div>
            <span class="rounded-full bg-base-content/5 px-2.5 py-1 text-xs font-medium text-base-content/60">PDF</span>
          </div>
          <iframe #preview [src]="pdfUrl" title="Vista previa del ticket" class="block h-[min(52vh,32rem)] w-full border-0 bg-base-300"></iframe>
        </div>
        <div class="mt-5 flex justify-end gap-2">
          <button appButton type="button" color="neutral" variant="ghost" (click)="closed.emit()">Cerrar</button>
          <button appButton type="button" (click)="imprimir(preview)">Imprimir</button>
        </div>
      }
    </app-modal>
  `,
})
export class VistaTicket {
  readonly paymentId = input.required<string>();
  readonly pagoReciente = input(false);
  readonly closed = output<void>();
  private readonly service = inject(PedidosMesaService);
  private readonly sanitizer = inject(DomSanitizer);
  protected readonly retry = signal(0);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly url = signal<SafeResourceUrl | null>(null);

  constructor() {
    effect((onCleanup) => {
      const id = this.paymentId();
      this.retry();
      this.loading.set(true);
      this.error.set(false);
      this.url.set(null);
      let objectUrl: string | undefined;
      const request = this.service.obtenerTicket(id).subscribe({
        next: (pdf) => {
          objectUrl = URL.createObjectURL(pdf);
          this.url.set(this.sanitizer.bypassSecurityTrustResourceUrl(`${objectUrl}#toolbar=0&navpanes=0&zoom=70`));
          this.loading.set(false);
        },
        error: () => { this.loading.set(false); this.error.set(true); },
      });
      onCleanup(() => { request.unsubscribe(); if (objectUrl) URL.revokeObjectURL(objectUrl); });
    });
  }

  protected imprimir(preview: HTMLIFrameElement): void {
    preview.contentWindow?.focus();
    preview.contentWindow?.print();
  }
}

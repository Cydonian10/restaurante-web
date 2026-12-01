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
      @if (pagoReciente()) { <p class="mb-3 text-sm" role="status">Pago registrado correctamente.</p> }
      @if (loading()) {
        <p role="status">Cargando ticket…</p>
      } @else if (error()) {
        <p role="alert" class="text-sm text-error">El pago ya fue registrado, pero no se pudo cargar el ticket.</p>
        <button appButton type="button" class="mt-3" (click)="retry.update(n => n + 1)">Reintentar</button>
      } @else if (url(); as pdfUrl) {
        <iframe #preview [src]="pdfUrl" title="Vista previa del ticket" class="h-[55vh] w-full rounded-lg border border-base-content/15 bg-white"></iframe>
        <div class="mt-4 flex justify-end gap-2">
          <button appButton type="button" variant="soft" (click)="closed.emit()">Cerrar</button>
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
          this.url.set(this.sanitizer.bypassSecurityTrustResourceUrl(objectUrl));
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

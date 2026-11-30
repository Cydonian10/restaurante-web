import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';
import { Button } from '../button/button';

let nextModalId = 0;
@Component({
  selector: 'app-modal',
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog class="m-auto w-[min(32rem,calc(100%-2rem))] max-h-[90vh] overflow-y-auto rounded-2xl border border-base-content/10 bg-base-200 p-6 text-base-content shadow-2xl backdrop:bg-black/60" [attr.aria-labelledby]="titleId" (cancel)="cancel($event)">
      <div class="mb-5 flex items-center justify-between gap-4 border-b border-base-content/10 pb-4">
        <h2 [id]="titleId" class="text-xl font-semibold">{{ title() }}</h2>
        <button appButton type="button" variant="ghost" color="neutral" size="icon" aria-label="Cerrar" [disabled]="busy()" (click)="cancel()">✕</button>
      </div>
      <ng-content />
    </dialog>
  `,
})
export class Modal implements AfterViewInit {
  readonly title = input.required<string>();
  readonly busy = input(false);
  readonly closed = output<void>();
  protected readonly titleId = `modal-title-${++nextModalId}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  ngAfterViewInit(): void { this.dialog().nativeElement.showModal(); }
  protected cancel(event?: Event): void { event?.preventDefault(); if (!this.busy()) this.closed.emit(); }
}

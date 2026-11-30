import { Component, effect, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { Button } from '../../../shared/components/button/button';
import { Input } from '../../../shared/components/input/input';

@Component({
  selector: 'app-password-dialog',
  imports: [Button, Input],
  templateUrl: './password-dialog.html',
})
export class PasswordDialog {
  readonly email = input.required<string>();
  readonly busy = input(false);
  readonly error = input('');
  readonly saved = output<string>();
  readonly cancelled = output<void>();
  protected readonly password = signal('');
  protected readonly attempted = signal(false);
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const dialog = this.dialog()?.nativeElement;
      if (dialog && !dialog.open) dialog.showModal();
    });
  }
  protected cancel(event?: Event): void {
    event?.preventDefault();
    if (!this.busy()) this.cancelled.emit();
  }
  protected submit(event: Event): void {
    event.preventDefault();
    this.attempted.set(true);
    if (!this.busy() && this.password().length >= 8 && this.password().length <= 128)
      this.saved.emit(this.password());
  }
}

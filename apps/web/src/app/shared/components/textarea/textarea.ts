import { Component, computed, input, model, output } from '@angular/core';
import { FormValueControl, ValidationError, WithOptionalFieldTree } from '@angular/forms/signals';

@Component({ selector: 'app-textarea', templateUrl: './textarea.html', host: { class: 'block' } })
export class Textarea implements FormValueControl<string> {
  readonly label = input.required<string>();
  readonly inputId = input('');
  readonly name = input('');
  readonly hint = input('');
  readonly required = input(false);
  readonly disabled = input(false);
  readonly value = model('');
  readonly error = input('');
  readonly touched = input(false);
  readonly errors = input<readonly WithOptionalFieldTree<ValidationError>[]>([]);
  readonly submitted = input(false);
  readonly touch = output<void>();
  readonly rows = input(4);
  readonly placeholder = input('');
  readonly autofocus = input(false);
  protected readonly id = computed(() => this.inputId() || this.name());
  protected readonly displayedError = computed(
    () =>
      this.error() || (this.touched() || this.submitted() ? (this.errors()[0]?.message ?? '') : ''),
  );
}

import { Component, computed, input, model, output } from '@angular/core';
import { FormValueControl, ValidationError, WithOptionalFieldTree } from '@angular/forms/signals';

@Component({ selector: 'app-select', templateUrl: './select.html', host: { class: 'block' } })
export class Select implements FormValueControl<string> {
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
  readonly options = input<readonly { value: string; label: string }[]>([]);
  readonly placeholder = input('');
  protected readonly id = computed(() => this.inputId() || this.name());
  protected readonly displayedError = computed(
    () =>
      this.error() || (this.touched() || this.submitted() ? (this.errors()[0]?.message ?? '') : ''),
  );
}

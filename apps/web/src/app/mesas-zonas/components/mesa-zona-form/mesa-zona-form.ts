import { ChangeDetectionStrategy, Component, input, linkedSignal, output, signal } from '@angular/core';
import { form, FormField, maxLength, pattern, required } from '@angular/forms/signals';
import { Button } from '../../../shared/components/button/button';
import { Input } from '../../../shared/components/input/input';

export interface DatosFormulario {
  name: string;
  zoneId: string;
  number: number;
  capacity: number;
}

@Component({
  selector: 'app-mesa-zona-form',
  imports: [Button, Input, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mesa-zona-form.html',
})
export class MesaZonaForm {
  readonly kind = input.required<'zona' | 'mesa'>();
  readonly editing = input(false);
  readonly initialName = input('');
  readonly initialZone = input('');
  readonly initialNumber = input('');
  readonly initialCapacity = input('');
  readonly zoneName = input('');
  readonly saving = input(false);
  readonly error = input('');
  readonly saved = output<DatosFormulario>();
  readonly cancelled = output<void>();
  protected readonly attempted = signal(false);
  private readonly model = linkedSignal(() => ({ name: this.initialName(), zoneId: this.initialZone(), number: this.initialNumber(), capacity: this.initialCapacity() }));
  protected readonly fields = form(this.model, (schema) => {
    required(schema.name, { message: 'Ingresa el nombre.', when: () => this.kind() === 'zona' });
    pattern(schema.name, /\S/, { message: 'Ingresa el nombre.', when: () => this.kind() === 'zona' });
    maxLength(schema.name, 120, { message: 'Máximo 120 caracteres.', when: () => this.kind() === 'zona' });
    required(schema.zoneId, { message: 'Selecciona una zona.', when: () => this.kind() === 'mesa' });
    pattern(schema.number, /^[1-9]\d*$/, { message: 'Ingresa un número entero positivo.', when: () => this.kind() === 'mesa' });
    required(schema.number, { message: 'Ingresa un número entero positivo.', when: () => this.kind() === 'mesa' });
    pattern(schema.capacity, /^[1-9]\d*$/, { message: 'Ingresa un número entero positivo.', when: () => this.kind() === 'mesa' });
    required(schema.capacity, { message: 'Ingresa un número entero positivo.', when: () => this.kind() === 'mesa' });
  });
  protected submit(event: Event): void {
    event.preventDefault();
    this.attempted.set(true);
    const value = this.model();
    if (this.saving() || this.fields().invalid()) return;
    const number = Number(value.number), capacity = Number(value.capacity);
    if (this.kind() === 'mesa' && (!Number.isSafeInteger(number) || !Number.isSafeInteger(capacity))) return;
    this.saved.emit({ name: value.name.trim(), zoneId: value.zoneId, number, capacity });
  }
}

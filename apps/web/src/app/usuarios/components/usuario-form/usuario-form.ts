import { Select } from '../../../shared/components/select/select';
import { Component, input, linkedSignal, output, signal } from '@angular/core';
import {
  email,
  form,
  FormField,
  maxLength,
  minLength,
  pattern,
  required,
} from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { LucideSave } from '@lucide/angular';
import { Button } from '../../../shared/components/button/button';
import { Input } from '../../../shared/components/input/input';
import {
  DatosEdicionUsuario,
  DatosUsuario,
  DetalleUsuario,
  RolUsuario,
} from '../../interfaces/usuario';

@Component({
  selector: 'app-usuario-form',
  imports: [Select, FormField, Input, Button, RouterLink, LucideSave],
  templateUrl: './usuario-form.html',
})
export class UsuarioForm {
  readonly saving = input(false);
  readonly error = input('');
  readonly usuario = input<DetalleUsuario | null>(null);
  readonly saved = output<DatosUsuario>();
  readonly edited = output<DatosEdicionUsuario>();
  protected readonly attempted = signal(false);
  protected readonly roles: readonly RolUsuario[] = [
    'ADMIN',
    'COCINA',
    'ATENCION',
    'MOZO',
    'CLIENTE',
  ];
  protected readonly roleOptions = this.roles.map((role) => ({ value: role, label: role }));
  private readonly model = linkedSignal(() => ({
    name: this.usuario()?.person?.name ?? '',
    email: this.usuario()?.email ?? '',
    password: '',
    role: this.usuario()?.role ?? '',
    lastName: this.usuario()?.person?.lastName ?? '',
    phone: this.usuario()?.person?.phone ?? '',
    document: this.usuario()?.person?.document ?? '',
    birthDate: this.usuario()?.person?.birthDate ?? '',
    residence: this.usuario()?.person?.residence ?? '',
  }));
  protected readonly fields = form(this.model, (schema) => {
    required(schema.name, { message: 'Ingresa el nombre.' });
    pattern(schema.name, /\S/, { message: 'Ingresa un nombre válido.' });
    maxLength(schema.name, 120, { message: 'Máximo 120 caracteres.' });
    required(schema.email, { message: 'Ingresa el correo.' });
    email(schema.email, { message: 'Ingresa un correo válido.' });
    required(schema.password, { message: 'Ingresa la contraseña.', when: () => !this.usuario() });
    minLength(schema.password, 8, { message: 'Mínimo 8 caracteres.', when: () => !this.usuario() });
    maxLength(schema.password, 128, {
      message: 'Máximo 128 caracteres.',
      when: () => !this.usuario(),
    });
    required(schema.role, { message: 'Selecciona un rol.' });
    pattern(schema.role, /^(ADMIN|COCINA|ATENCION|MOZO|CLIENTE)$/, {
      message: 'Selecciona un rol válido.',
    });
    maxLength(schema.lastName, 120, { message: 'Máximo 120 caracteres.' });
    maxLength(schema.phone, 30, { message: 'Máximo 30 caracteres.' });
    maxLength(schema.document, 50, { message: 'Máximo 50 caracteres.' });
    maxLength(schema.residence, 200, { message: 'Máximo 200 caracteres.' });
  });
  protected submit(event: Event): void {
    event.preventDefault();
    this.attempted.set(true);
    if (this.fields().invalid() || this.saving()) return;
    const value = this.model();
    if (this.usuario()) {
      const optional = (s: string) => s.trim() || null;
      this.edited.emit({
        name: value.name.trim(),
        email: value.email,
        role: value.role as RolUsuario,
        lastName: optional(value.lastName),
        phone: optional(value.phone),
        document: optional(value.document),
        birthDate: optional(value.birthDate),
        residence: optional(value.residence),
      });
      return;
    }
    const optional = (s: string) => s.trim() || undefined;
    this.saved.emit({
      name: value.name.trim(),
      email: value.email,
      password: value.password,
      role: value.role as RolUsuario,
      lastName: optional(value.lastName),
      phone: optional(value.phone),
      document: optional(value.document),
      birthDate: optional(value.birthDate),
      residence: optional(value.residence),
    });
  }
}

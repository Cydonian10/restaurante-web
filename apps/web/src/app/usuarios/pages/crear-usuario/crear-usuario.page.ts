import { SectionHeader } from '@shared/components/section-header/section-header';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideArrowLeft } from '@lucide/angular';
import { injectMutation, QueryClient } from '@tanstack/angular-query';
import { Button } from '../../../shared/components/button/button';
import { AlertService } from '../../../shared/services/alert';
import { DatosUsuario } from '../../interfaces/usuario';
import { UsuarioForm } from '../../components/usuario-form/usuario-form';
import { UsuariosService } from '../../services/usuarios.service';

@Component({
  selector: 'app-crear-usuario-page',
  imports: [SectionHeader, UsuarioForm, RouterLink, Button, LucideArrowLeft],
  templateUrl: './crear-usuario.page.html',
})
export class CrearUsuarioPage {
  private readonly service = inject(UsuariosService);
  private readonly client = inject(QueryClient);
  private readonly router = inject(Router);
  private readonly alerts = inject(AlertService);
  protected readonly mutation = injectMutation(() => this.service.create());
  protected readonly error = signal('');

  protected async save(data: DatosUsuario): Promise<void> {
    this.error.set('');
    try {
      await this.mutation.mutateAsync(data);
      await this.client.invalidateQueries({ queryKey: ['usuarios', 'list'] });
      this.alerts.success('Usuario creado correctamente.');
      await this.router.navigateByUrl('/admin/usuarios');
    } catch (error) {
      this.error.set(
        error instanceof HttpErrorResponse && error.status === 409
          ? 'El correo ya está registrado.'
          : 'No se pudo crear el usuario. Revisa los datos e inténtalo de nuevo.',
      );
    }
  }
}

import { SectionHeader } from '@shared/components/section-header/section-header';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LucideArrowLeft } from '@lucide/angular';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { Button } from '../../../shared/components/button/button';
import { AlertService } from '../../../shared/services/alert';
import { UsuarioForm } from '../../components/usuario-form/usuario-form';
import { DatosEdicionUsuario } from '../../interfaces/usuario';
import { UsuariosService } from '../../services/usuarios.service';

@Component({
  selector: 'app-editar-usuario-page',
  imports: [SectionHeader, UsuarioForm, RouterLink, Button, LucideArrowLeft],
  templateUrl: './editar-usuario.page.html',
})
export class EditarUsuarioPage {
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
  private readonly service = inject(UsuariosService);
  private readonly client = inject(QueryClient);
  private readonly router = inject(Router);
  private readonly alerts = inject(AlertService);
  protected readonly error = signal('');
  protected readonly query = injectQuery(() => ({
    ...this.service.detail(this.id),
    retry: false,
    staleTime: Infinity,
  }));
  protected readonly mutation = injectMutation(() => this.service.update());

  protected missing(): boolean {
    return (
      this.query.error() instanceof HttpErrorResponse &&
      (this.query.error() as HttpErrorResponse).status === 404
    );
  }

  protected async save(data: DatosEdicionUsuario): Promise<void> {
    this.error.set('');
    try {
      await this.mutation.mutateAsync({ id: this.id, data });
      await this.client.invalidateQueries({ queryKey: ['usuarios'] });
      this.alerts.success('Usuario actualizado correctamente.');
      await this.router.navigateByUrl('/admin/usuarios');
    } catch (error) {
      const message =
        error instanceof HttpErrorResponse && error.status === 409 ? error.error?.message : null;
      this.error.set(
        typeof message === 'string'
          ? message
          : 'No se pudo actualizar el usuario. Revisa los datos e inténtalo de nuevo.',
      );
    }
  }
}

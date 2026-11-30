import { SectionHeader } from '@shared/components/section-header/section-header';
import { Select } from '../../../shared/components/select/select';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCircleCheck, LucideCircleX, LucidePlus, LucideRefreshCw } from '@lucide/angular';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { ConfirmDialog } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { AlertService } from '../../../shared/services/alert';
import { PasswordDialog } from '../../components/password-dialog/password-dialog';
import { Button } from '../../../shared/components/button/button';
import { Input } from '../../../shared/components/input/input';
import { Pagination } from '../../../shared/components/pagination/pagination';
import { Table, TableColumn } from '../../../shared/components/table/table';
import { RolUsuario, Usuario } from '../../interfaces/usuario';
import { UsuariosService } from '../../services/usuarios.service';

@Component({
  selector: 'app-usuarios-page',
  imports: [SectionHeader, 
    Select,
    Button,
    Input,
    Pagination,
    Table,
    ConfirmDialog,
    PasswordDialog,
    RouterLink,
    LucideCircleCheck,
    LucideCircleX,
    LucidePlus,
    LucideRefreshCw,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './usuarios.page.html',
})
export class UsuariosPage {
  private readonly service = inject(UsuariosService);
  private readonly client = inject(QueryClient);
  private readonly alerts = inject(AlertService);
  protected readonly selected = signal<Usuario | null>(null);
  protected readonly passwordUser = signal<Usuario | null>(null);
  protected readonly passwordError = signal('');
  protected readonly activityMutation = injectMutation(() => this.service.setActivity());
  protected readonly passwordMutation = injectMutation(() => this.service.setPassword());
  protected readonly page = signal(1);
  protected readonly search = signal('');
  protected readonly role = signal<RolUsuario | ''>('');
  protected readonly roles: readonly RolUsuario[] = [
    'ADMIN',
    'COCINA',
    'ATENCION',
    'MOZO',
    'CLIENTE',
  ];
  protected readonly roleOptions = this.roles.map((role) => ({ value: role, label: role }));
  protected readonly columns: readonly TableColumn[] = [
    { key: 'nombre', label: 'Nombre completo' },
    { key: 'email', label: 'Correo' },
    { key: 'telefono', label: 'Teléfono' },
    { key: 'role', label: 'Rol' },
    { key: 'verificacion', label: 'Correo verificado' },
    { key: 'estado', label: 'Estado' },
    { key: 'acciones', label: 'Acciones' },
  ];
  protected readonly filters = computed(() => ({
    page: this.page(),
    limit: 10,
    ...(this.search().trim() ? { search: this.search().trim() } : {}),
    ...(this.role() ? { role: this.role() as RolUsuario } : {}),
  }));
  protected readonly query = injectQuery(() => this.service.list(this.filters()));
  protected changeSearch(value: string): void {
    this.page.set(1);
    this.search.set(value);
  }
  protected changeRole(value: string): void {
    this.page.set(1);
    this.role.set(value as RolUsuario | '');
  }
  protected async changeActivity(usuario: Usuario): Promise<void> {
    if (this.activityMutation.isPending()) return;
    try {
      await this.activityMutation.mutateAsync({ id: usuario.id, isActive: !usuario.isActive });
      this.selected.set(null);
      await this.client.invalidateQueries({ queryKey: ['usuarios'] });
      this.alerts.success(usuario.isActive ? 'Usuario desactivado.' : 'Usuario reactivado.');
    } catch (error) {
      this.selected.set(null);
      const message =
        error instanceof HttpErrorResponse && error.status === 409 ? error.error?.message : null;
      this.alerts.error(
        typeof message === 'string' ? message : 'No se pudo cambiar el estado del usuario.',
      );
    }
  }
  protected async changePassword(password: string): Promise<void> {
    const user = this.passwordUser();
    if (!user || this.passwordMutation.isPending()) return;
    this.passwordError.set('');
    try {
      await this.passwordMutation.mutateAsync({ id: user.id, password });
      this.passwordUser.set(null);
      this.alerts.success('Contraseña actualizada. Las sesiones anteriores se cerrarán.');
    } catch {
      this.passwordError.set('No se pudo cambiar la contraseña. Inténtalo de nuevo.');
    }
  }
}

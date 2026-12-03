import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import {
  LucideHouse,
  LucideUsers,
  LucideUtensils,
  LucideLayoutGrid,
  LucideChartBar,
} from '@lucide/angular';
import { AuthService } from '../../auth/services/auth.service';
import { puedeConsultarMesas } from '../../mesas-zonas/pages/mesas-zonas-access/mesas-zonas-access.page';
import { puedeConsultarCocina } from '../../cocina/pages/cocina-access/cocina-access.page';
import { Sidebar, SidebarSection } from '../../shared/components/sidebar/sidebar';

@Component({
  selector: 'app-admin-layout',
  imports: [Sidebar, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sidebar [sections]="sections()" />
    <div class="min-h-screen px-4 pt-16 pb-8 md:ml-58.75 md:px-8 md:pt-8">
      <router-outlet />
    </div>
  `,
})
export class AdminLayout {
  private readonly auth = inject(AuthService);
  protected readonly sections = computed<readonly SidebarSection[]>(() => [
    {
      label: 'Administración',
      items: [
        { label: 'Panel', route: '/admin', icon: LucideHouse },
        ...(this.auth.user()?.role === 'ADMIN'
          ? [{ label: 'Dashboard', route: '/admin/dashboard', icon: LucideChartBar }]
          : []),
        ...(puedeConsultarCocina(this.auth.user()?.role)
          ? [{ label: 'Cocina', route: '/admin/cocina', icon: LucideUtensils }]
          : []),
        ...(puedeConsultarMesas(this.auth.user()?.role)
          ? [{ label: 'Mesas y zonas', route: '/admin/mesas-zonas', icon: LucideLayoutGrid }]
          : []),
        { label: 'Productos', route: '/admin/productos', icon: LucideUtensils },
        { label: 'Usuarios', route: '/admin/usuarios', icon: LucideUsers },
      ],
    },
  ]);
}

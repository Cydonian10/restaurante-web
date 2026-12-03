import { Routes } from '@angular/router';
import { authGuard } from '@auth/guards/auth.guard';
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'auth/login' },
  {
    path: 'auth/login',
    loadComponent: () => import('./auth/pages/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'auth/callback',
    loadComponent: () =>
      import('./auth/pages/google-callback/google-callback.page').then((m) => m.GoogleCallbackPage),
  },
  {
    path: 'admin',
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    loadComponent: () => import('./layouts/admin/admin').then((m) => m.AdminLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./auth/pages/panel/panel.page').then((m) => m.PanelPage),
      },
      {
        path: 'dashboard',
        data: { modulo: 'el dashboard' },
        loadComponent: () =>
          import('./productos/pages/productos-access.page').then((m) => m.ProductosAccessPage),
        children: [{
          path: '',
          loadComponent: () =>
            import('./dashboard/pages/dashboard/dashboard.page').then((m) => m.DashboardPage),
        }],
      },
      {
        path: 'cocina',
        loadComponent: () =>
          import('./cocina/pages/cocina-access/cocina-access.page').then((m) => m.CocinaAccessPage),
      },
      {
        path: 'mesas-zonas',
        loadComponent: () =>
          import('./mesas-zonas/pages/mesas-zonas-access/mesas-zonas-access.page').then((m) => m.MesasZonasAccessPage),
      },
      {
        path: 'usuarios',
        data: { modulo: 'usuarios' },
        loadComponent: () =>
          import('./productos/pages/productos-access.page').then((m) => m.ProductosAccessPage),
        children: [
          {
            path: '',
            pathMatch: 'full',
            loadComponent: () =>
              import('@usuarios/pages/usuarios/usuarios.page').then((m) => m.UsuariosPage),
          },
          {
            path: 'crear',
            loadComponent: () =>
              import('./usuarios/pages/crear-usuario/crear-usuario.page').then(
                (m) => m.CrearUsuarioPage,
              ),
          },
          {
            path: ':id/editar',
            loadComponent: () =>
              import('./usuarios/pages/editar-usuario/editar-usuario.page').then(
                (m) => m.EditarUsuarioPage,
              ),
          },
        ],
      },
      {
        path: 'productos',
        loadComponent: () =>
          import('@productos/pages/productos-access.page').then((m) => m.ProductosAccessPage),
        children: [
          {
            path: '',
            pathMatch: 'full',
            loadComponent: () =>
              import('./productos/pages/productos/productos.page').then((m) => m.ProductosPage),
          },
          {
            path: 'crear',
            loadComponent: () =>
              import('./productos/pages/crear-producto/crear-producto.page').then(
                (m) => m.CrearProductoPage,
              ),
          },
          {
            path: ':id/editar',
            loadComponent: () =>
              import('./productos/pages/editar-producto/editar-producto.page').then(
                (m) => m.EditarProductoPage,
              ),
          },
        ],
      },
    ],
  },
  { path: '**', redirectTo: 'auth/login' },
];

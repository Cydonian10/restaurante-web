import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { mutationOptions, queryOptions } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  DatosUsuario,
  DatosEdicionUsuario,
  DetalleUsuario,
  FiltrosUsuarios,
  PaginaUsuarios,
  UsuarioCreado,
} from '../interfaces/usuario';

@Injectable({ providedIn: 'root' })
export class UsuariosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.api.replace(/\/$/, '')}/users`;

  list(filtros: FiltrosUsuarios) {
    let params = new HttpParams().set('page', filtros.page).set('limit', filtros.limit);
    if (filtros.search?.trim()) params = params.set('search', filtros.search.trim());
    if (filtros.role) params = params.set('role', filtros.role);
    return queryOptions({
      queryKey: ['usuarios', 'list', filtros] as const,
      queryFn: () => lastValueFrom(this.http.get<PaginaUsuarios>(this.url, { params })),
    });
  }

  create() {
    return mutationOptions({
      mutationFn: (data: DatosUsuario) =>
        lastValueFrom(this.http.post<UsuarioCreado>(this.url, data)),
    });
  }

  detail(id: string) {
    return queryOptions({
      queryKey: ['usuarios', 'detail', id] as const,
      queryFn: () => lastValueFrom(this.http.get<DetalleUsuario>(`${this.url}/${id}`)),
    });
  }

  update() {
    return mutationOptions({
      mutationFn: ({ id, data }: { id: string; data: DatosEdicionUsuario }) =>
        lastValueFrom(this.http.put<DetalleUsuario>(`${this.url}/${id}`, data)),
    });
  }

  setActivity() {
    return mutationOptions({
      mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
        lastValueFrom(
          this.http.patch<{ id: string; isActive: boolean }>(`${this.url}/${id}/activity`, {
            isActive,
          }),
        ),
    });
  }

  setPassword() {
    return mutationOptions({
      mutationFn: ({ id, password }: { id: string; password: string }) =>
        lastValueFrom(this.http.patch<void>(`${this.url}/${id}/password`, { password })),
    });
  }
}

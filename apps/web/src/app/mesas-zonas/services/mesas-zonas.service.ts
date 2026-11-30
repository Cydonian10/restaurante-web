import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { mutationOptions, queryOptions } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CambiosMesa, DatosMesa, DatosZona, Zona } from '../interfaces/mesas-zonas';

@Injectable({ providedIn: 'root' })
export class MesasZonasService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.api.replace(/\/$/, '')}/dining`;

  list() {
    return queryOptions({
      queryKey: ['mesas-zonas', 'list'] as const,
      queryFn: () => lastValueFrom(this.http.get<Zona[]>(`${this.url}/zones`)),
    });
  }

  createZone() {
    return mutationOptions({
      mutationFn: (data: DatosZona) => lastValueFrom(this.http.post(`${this.url}/zones`, data)),
    });
  }

  updateZone() {
    return mutationOptions({
      mutationFn: ({ id, data }: { id: string; data: DatosZona }) =>
        lastValueFrom(this.http.patch(`${this.url}/zones/${id}`, data)),
    });
  }

  deleteZone() {
    return mutationOptions({
      mutationFn: (id: string) => lastValueFrom(this.http.delete(`${this.url}/zones/${id}`)),
    });
  }

  createTable() {
    return mutationOptions({
      mutationFn: (data: DatosMesa) => lastValueFrom(this.http.post(`${this.url}/tables`, data)),
    });
  }

  updateTable() {
    return mutationOptions({
      mutationFn: ({ id, data }: { id: string; data: CambiosMesa }) =>
        lastValueFrom(this.http.patch(`${this.url}/tables/${id}`, data)),
    });
  }

  deleteTable() {
    return mutationOptions({
      mutationFn: (id: string) => lastValueFrom(this.http.delete(`${this.url}/tables/${id}`)),
    });
  }
}

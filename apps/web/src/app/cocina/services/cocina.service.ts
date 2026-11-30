import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { AuthService } from '../../auth/services/auth.service';
import { environment } from '../../../environments/environment';
import { UnidadCocina } from '../interfaces/unidad-cocina';
import { EstadoUnidadPedido, UnidadPedido } from '../../mesas-zonas/interfaces/pedidos-mesa';

export type EstadoConexionCocina = 'desconectado' | 'conectando' | 'conectado';

interface AnulacionCocina {
  id: string;
  updatedAt: string;
}

const INTERVALO_RECONEXION = 3000;
const INTERVALO_RESPALDO = 15000;

/** Instanciar en la página de cocina para limitar la conexión a su ciclo de vida. */
@Injectable()
export class CocinaService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly api = environment.api.replace(/\/$/, '');
  private readonly unidadesState = signal<UnidadCocina[]>([]);
  private readonly conexionState = signal<EstadoConexionCocina>('desconectado');
  private readonly cargandoState = signal(false);
  private readonly errorState = signal(false);

  readonly unidades = this.unidadesState.asReadonly();
  readonly conexion = this.conexionState.asReadonly();
  readonly cargando = this.cargandoState.asReadonly();
  readonly error = this.errorState.asReadonly();

  /** Persiste el cambio antes de mover la tarjeta; la respuesta HTTP no incluye el contexto de mesa. */
  async avanzar(unidad: UnidadCocina, status: EstadoUnidadPedido): Promise<void> {
    const actualizada = await lastValueFrom(
      this.http.patch<UnidadPedido>(`${this.api}/kitchen/items/${unidad.id}/status`, { status }),
    );
    if (this.activo) this.recibir({ ...unidad, ...actualizada });
  }

  private socket: WebSocket | null = null;
  private reconexion: ReturnType<typeof setTimeout> | null = null;
  private respaldo: ReturnType<typeof setInterval> | null = null;
  private activo = false;
  private generacion = 0;
  private consulta: Promise<void> | null = null;
  private consultarDespues = false;
  private cambiosDuranteConsulta: UnidadCocina[] = [];
  private readonly anulaciones = new Map<string, number>();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.detener());
  }

  iniciar(): void {
    if (this.activo) return;
    this.activo = true;
    this.generacion++;
    void this.actualizar();
    this.iniciarRespaldo();
    this.conectar();
  }

  detener(): void {
    this.activo = false;
    this.generacion++;
    this.consultarDespues = false;
    this.cambiosDuranteConsulta = [];
    this.anulaciones.clear();
    this.detenerRespaldo();
    if (this.reconexion !== null) clearTimeout(this.reconexion);
    this.reconexion = null;
    const socket = this.socket;
    this.socket = null;
    socket?.close();
    this.conexionState.set('desconectado');
    this.cargandoState.set(false);
  }

  /** Consulta la cola, preservando los eventos que lleguen durante la solicitud. */
  actualizar(): Promise<void> {
    if (!this.activo) return Promise.resolve();
    if (this.consulta) {
      this.consultarDespues = true;
      return this.consulta;
    }

    const generacion = this.generacion;
    this.cambiosDuranteConsulta = [];
    this.cargandoState.set(true);
    const consulta = lastValueFrom(this.http.get<UnidadCocina[]>(`${this.api}/kitchen/items`))
      .then((unidades) => {
        if (!this.activo || this.generacion !== generacion) return;
        let resultado = unidades.filter((unidad) => this.noAnulada(unidad));
        for (const unidad of this.cambiosDuranteConsulta) {
          resultado = this.incorporar(resultado, unidad);
        }
        this.unidadesState.set(resultado);
        this.errorState.set(false);
      })
      .catch(() => {
        if (this.activo && this.generacion === generacion) this.errorState.set(true);
      })
      .finally(() => {
        if (this.consulta !== consulta) return;
        this.consulta = null;
        if (!this.activo) return;
        this.cargandoState.set(false);
        if (this.consultarDespues || this.generacion !== generacion) {
          this.consultarDespues = false;
          void this.actualizar();
        }
      });
    this.consulta = consulta;
    return consulta;
  }

  private conectar(): void {
    if (!this.activo || this.socket) return;
    const token = this.auth.token();
    if (!token) {
      this.detener();
      return;
    }

    this.conexionState.set('conectando');
    let socket: WebSocket;
    try {
      socket = new WebSocket(`${this.api.replace(/^http/i, 'ws')}/kitchen/events`);
    } catch {
      this.desconectado();
      return;
    }
    this.socket = socket;
    socket.onopen = () => {
      if (this.socket === socket) {
        socket.send(JSON.stringify({ event: 'authenticate', data: { token } }));
      }
    };
    socket.onmessage = (message) => {
      if (this.socket !== socket) return;
      try {
        const payload = JSON.parse(message.data as string) as {
          event?: string;
          data?: UnidadCocina | AnulacionCocina | { items?: UnidadCocina[] } | null;
        };
        if (payload.event === 'authenticated') {
          this.conexionState.set('conectado');
          this.detenerRespaldo();
          void this.actualizar();
        } else if (this.conexionState() === 'conectado' && payload.event === 'order.created') {
          const data = payload.data as { items?: UnidadCocina[] } | null;
          if (Array.isArray(data?.items)) data.items.forEach((item) => this.recibir(item));
        } else if (
          this.conexionState() === 'conectado' &&
          payload.event === 'order.item.status-changed'
        ) {
          this.recibir(payload.data as UnidadCocina);
        } else if (
          this.conexionState() === 'conectado' &&
          payload.event === 'order.item.cancelled'
        ) {
          this.recibirAnulacion(payload.data as AnulacionCocina);
        }
      } catch {
        // Ignorar mensajes que no respetan el protocolo del servidor.
      }
    };
    socket.onerror = () => socket.close();
    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.desconectado();
    };
  }

  private desconectado(): void {
    if (!this.activo) return;
    this.conexionState.set('desconectado');
    this.iniciarRespaldo();
    if (this.reconexion === null) {
      this.reconexion = setTimeout(() => {
        this.reconexion = null;
        this.conectar();
      }, INTERVALO_RECONEXION);
    }
  }

  private iniciarRespaldo(): void {
    if (this.respaldo !== null) return;
    this.respaldo = setInterval(() => void this.actualizar(), INTERVALO_RESPALDO);
  }

  private detenerRespaldo(): void {
    if (this.respaldo !== null) clearInterval(this.respaldo);
    this.respaldo = null;
  }

  private recibir(unidad: UnidadCocina | null | undefined): void {
    if (!unidad || typeof unidad.id !== 'string' || typeof unidad.updatedAt !== 'string') return;
    if (this.consulta) this.cambiosDuranteConsulta.push(unidad);
    this.unidadesState.update((actuales) => this.incorporar(actuales, unidad));
  }

  private recibirAnulacion(anulacion: AnulacionCocina | null | undefined): void {
    if (!anulacion || typeof anulacion.id !== 'string' || typeof anulacion.updatedAt !== 'string') return;
    const fecha = Date.parse(anulacion.updatedAt);
    if (!Number.isFinite(fecha)) return;
    const anterior = this.anulaciones.get(anulacion.id);
    if (anterior === undefined || fecha > anterior) this.anulaciones.set(anulacion.id, fecha);
    this.unidadesState.update((actuales) => actuales.filter((unidad) => this.noAnulada(unidad)));
  }

  private noAnulada(unidad: UnidadCocina): boolean {
    const anuladaEn = this.anulaciones.get(unidad.id);
    return anuladaEn === undefined || Date.parse(unidad.updatedAt) > anuladaEn;
  }

  private incorporar(actuales: UnidadCocina[], unidad: UnidadCocina): UnidadCocina[] {
    if (!this.noAnulada(unidad)) return actuales;
    const indice = actuales.findIndex((actual) => actual.id === unidad.id);
    if (indice < 0) return [...actuales, unidad];
    if (actuales[indice].updatedAt > unidad.updatedAt) return actuales;
    const resultado = [...actuales];
    resultado[indice] = unidad;
    return resultado;
  }
}

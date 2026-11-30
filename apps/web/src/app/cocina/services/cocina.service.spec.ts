import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthService } from '../../auth/services/auth.service';
import { UnidadCocina } from '../interfaces/unidad-cocina';
import { CocinaService } from './cocina.service';

class SocketPrueba {
  static instancias: SocketPrueba[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((message: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  send = vi.fn();
  constructor(readonly url: string) { SocketPrueba.instancias.push(this); }
  close(): void { this.onclose?.(); }
  emitir(event: string, data?: unknown): void {
    this.onmessage?.({ data: JSON.stringify({ event, data }) });
  }
}

const unidad = (id = 'i1', updatedAt = '2026-11-30T12:00:00.000Z'): UnidadCocina => ({
  id, orderId: 'o1', productId: 'p1', productName: 'Lomo saltado', unitPrice: '20.00',
  status: 'PENDING', deliveredAt: null, cancellationReason: null, cancelledAt: null,
  cancelledByUserId: null, createdAt: '2026-11-30T11:00:00.000Z', updatedAt,
  productType: 'PLATO_FONDO', tableNumber: 1, zoneName: 'Salón', customerDisplayName: 'Ana',
});

describe('sincronización de anulaciones en cocina', () => {
  let service: CocinaService;
  let http: HttpTestingController;
  const cola = () => http.expectOne((request) => request.url.endsWith('/kitchen/items'));
  const microtareas = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };

  beforeEach(() => {
    vi.useFakeTimers();
    SocketPrueba.instancias = [];
    vi.stubGlobal('WebSocket', SocketPrueba);
    TestBed.configureTestingModule({ providers: [CocinaService, provideHttpClient(), provideHttpClientTesting(),
      { provide: AuthService, useValue: { token: () => 'token-prueba' } },
    ] });
    service = TestBed.inject(CocinaService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    service.detener();
    http.verify();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  async function conectar(items = [unidad()]): Promise<SocketPrueba> {
    service.iniciar();
    cola().flush(items);
    await microtareas();
    const socket = SocketPrueba.instancias[0];
    socket.onopen?.();
    expect(socket.send).toHaveBeenCalledWith(JSON.stringify({ event: 'authenticate', data: { token: 'token-prueba' } }));
    socket.emitir('authenticated');
    cola().flush(items);
    await microtareas();
    return socket;
  }

  it('retira solamente la unidad anulada y conserva las entregadas', async () => {
    const entregada = { ...unidad('i2'), status: 'DELIVERED' as const, deliveredAt: '2026-11-30T12:00:00.000Z' };
    const socket = await conectar([unidad(), entregada]);
    socket.emitir('order.item.cancelled', { id: 'i1', updatedAt: '2026-11-30T12:01:00.000Z' });
    expect(service.unidades()).toEqual([entregada]);
  });

  it('no reincorpora una anulada cuando llega después un evento de estado anterior', async () => {
    const socket = await conectar();
    socket.emitir('order.item.cancelled', { id: 'i1', updatedAt: '2026-11-30T12:01:00.000Z' });
    socket.emitir('order.item.status-changed', unidad());
    socket.emitir('order.item.status-changed', unidad('i1', '2026-11-30T12:01:00.000Z'));
    socket.emitir('order.created', { items: [unidad()] });
    expect(service.unidades()).toEqual([]);
  });

  it('ignora una anulación más antigua que la unidad confirmada', async () => {
    const actual = unidad('i1', '2026-11-30T12:02:00.000Z');
    const socket = await conectar([actual]);
    socket.emitir('order.item.cancelled', { id: 'i1', updatedAt: '2026-11-30T12:01:00.000Z' });
    expect(service.unidades()).toEqual([actual]);
  });

  it('conserva la anulación que llega mientras está pendiente una consulta anterior', async () => {
    const socket = await conectar();
    const actualizacion = service.actualizar();
    const consulta = cola();
    socket.emitir('order.item.cancelled', { id: 'i1', updatedAt: '2026-11-30T12:01:00.000Z' });
    consulta.flush([unidad()]);
    await actualizacion;
    expect(service.unidades()).toEqual([]);
  });

  it('tampoco reincorpora una anulada con una consulta obsoleta iniciada después del evento', async () => {
    const socket = await conectar();
    socket.emitir('order.item.cancelled', { id: 'i1', updatedAt: '2026-11-30T12:01:00.000Z' });
    const actualizacion = service.actualizar();
    cola().flush([unidad()]);
    await actualizacion;
    expect(service.unidades()).toEqual([]);
  });

  it('recupera la cola confirmada al reconectar aunque no haya recibido el evento de anulación', async () => {
    const socket = await conectar([unidad(), unidad('i2')]);
    socket.close();
    expect(service.conexion()).toBe('desconectado');
    vi.advanceTimersByTime(3000);
    const reconectado = SocketPrueba.instancias[1];
    expect(reconectado).toBeDefined();
    reconectado.emitir('authenticated');
    cola().flush([unidad('i2')]);
    await microtareas();
    expect(service.conexion()).toBe('conectado');
    expect(service.unidades().map(({ id }) => id)).toEqual(['i2']);
    socket.emitir('order.item.status-changed', unidad());
    expect(service.unidades().map(({ id }) => id)).toEqual(['i2']);
  });
});

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query';
import { PedidosMesaService } from './pedidos-mesa.service';

describe('operaciones de pedidos de mesa', () => {
  let service: PedidosMesaService;
  let http: HttpTestingController;
  let client: QueryClient;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(PedidosMesaService);
    http = TestBed.inject(HttpTestingController);
    client = new QueryClient();
  });
  afterEach(() => { http.verify(); client.clear(); });

  it('entrega una unidad lista con el estado DELIVERED', async () => {
    const pending = client.getMutationCache().build(client, service.entregarUnidad()).execute('i1');
    await new Promise((resolve) => setTimeout(resolve, 0));
    const req = http.expectOne((r) => r.url.endsWith('/kitchen/items/i1/status'));
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ status: 'DELIVERED' });
    req.flush({ id: 'i1', status: 'DELIVERED' });
    expect((await pending).status).toBe('DELIVERED');
  });

  it.each([['seleccionadas', ['i1', 'i2']], ['pedido completo', undefined]])(
    'envía motivo y alcance para anular %s y conserva el resultado parcial',
    async (_scope, itemIds) => {
      const pending = client.getMutationCache().build(client, service.anularUnidades())
        .execute({ orderId: 'o1', data: { reason: 'Cliente cambió de pedido', ...(itemIds ? { itemIds } : {}) } });
      await new Promise((resolve) => setTimeout(resolve, 0));
      const req = http.expectOne((r) => r.url.endsWith('/orders/o1/cancellations'));
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ reason: 'Cliente cambió de pedido', ...(itemIds ? { itemIds } : {}) });
      const result = { cancelledItemIds: ['i1'], notCancelled: [{ id: 'i2', status: 'READY' }] };
      req.flush(result);
      expect(await pending).toEqual(result);
    },
  );
});

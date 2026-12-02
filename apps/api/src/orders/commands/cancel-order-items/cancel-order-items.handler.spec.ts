import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { commandFixture } from '../../../../test/orders-unit.fixture.js';
import { UserRole } from '../../../users/enums/user-role.enum.js';
import { OrderItem } from '../../entities/order-item.entity.js';
import { OrderItemStatus } from '../../enums/order-item-status.enum.js';
import { type KitchenEvents } from '../../realtime/kitchen-events.service.js';
import { CancelOrderItemsCommand } from './cancel-order-items.command.js';
import { CancelOrderItemsHandler } from './cancel-order-items.handler.js';

function fixture(statuses: OrderItemStatus[] = [OrderItemStatus.PENDING]) {
  const base = commandFixture();
  const items = statuses.map((status, index) => ({
    id: `item-${index}`,
    orderId: 'order',
    status,
    cancellationReason: null,
    cancelledAt: null,
    cancelledByUserId: null,
    updatedAt: new Date(),
  }));
  const query = {
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    setLock: vi.fn().mockReturnThis(),
    andWhere: vi.fn().mockReturnThis(),
    getMany: vi.fn().mockResolvedValue(items),
  };
  const repository = {
    createQueryBuilder: vi.fn(() => query),
    findBy: vi.fn().mockImplementation(async () => items),
  };
  const original = base.manager.getRepository.getMockImplementation()!;
  base.manager.getRepository.mockImplementation((entity) =>
    entity === OrderItem ? repository : original(entity),
  );
  base.manager.save.mockImplementation(async (_entity, value) => value);
  const events = { itemCancelled: vi.fn().mockResolvedValue(undefined) };
  const handler = new CancelOrderItemsHandler(
    base.db,
    events as unknown as KitchenEvents,
  );
  const command = (
    role: UserRole = UserRole.ADMIN,
    itemIds?: string[],
    reason = '  Duplicado  ',
  ) => new CancelOrderItemsCommand('order', reason, itemIds, 'user', role);
  return { ...base, items, query, events, handler, command };
}

describe('CancelOrderItemsHandler', () => {
  it.each([UserRole.ADMIN, UserRole.MOZO])(
    '%s anula pendientes con motivo y auditoría',
    async (role) => {
      const f = fixture([OrderItemStatus.PENDING, OrderItemStatus.PENDING]);
      const result = await f.handler.execute(f.command(role));
      expect(result).toEqual({
        cancelledItemIds: ['item-0', 'item-1'],
        notCancelled: [],
      });
      for (const item of f.items)
        expect(item).toMatchObject({
          status: OrderItemStatus.CANCELLED,
          cancellationReason: 'Duplicado',
          cancelledAt: expect.any(Date),
          cancelledByUserId: 'user',
        });
      expect(f.items[0].cancelledAt).toEqual(f.items[1].cancelledAt);
      expect(f.sessionRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'session' },
        lock: { mode: 'pessimistic_write' },
      });
      expect(f.query.setLock).toHaveBeenCalledWith('pessimistic_write');
    },
  );

  it.each([UserRole.COCINA, UserRole.ATENCION, UserRole.CLIENTE])(
    'deniega %s sin abrir transacción',
    async (role) => {
      const f = fixture();
      await expect(f.handler.execute(f.command(role))).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(f.db.transaction).not.toHaveBeenCalled();
      expect(f.events.itemCancelled).not.toHaveBeenCalled();
    },
  );

  it.each(['', '   '])('rechaza motivo vacío %j', async (reason) => {
    const f = fixture();
    await expect(
      f.handler.execute(f.command(UserRole.ADMIN, undefined, reason)),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(f.db.transaction).not.toHaveBeenCalled();
  });

  it.each([{ itemIds: [] }, { itemIds: ['item-0', 'item-0'] }])(
    'rechaza selección vacía o duplicada %j',
    async ({ itemIds }) => {
      const f = fixture();
      await expect(
        f.handler.execute(f.command(UserRole.ADMIN, itemIds)),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(f.manager.save).not.toHaveBeenCalled();
    },
  );

  it('confirma solo pendientes y devuelve los estados de las restantes', async () => {
    const f = fixture([
      OrderItemStatus.PENDING,
      OrderItemStatus.IN_PREPARATION,
      OrderItemStatus.READY,
      OrderItemStatus.DELIVERED,
      OrderItemStatus.CANCELLED,
    ]);
    const before = f.items.slice(1).map((item) => ({ ...item }));
    const result = await f.handler.execute(f.command());
    expect(result).toEqual({
      cancelledItemIds: ['item-0'],
      notCancelled: before.map(({ id, status }) => ({ id, status })),
    });
    expect(f.items.slice(1)).toEqual(before);
    expect(f.manager.save).toHaveBeenCalledWith(OrderItem, [f.items[0]]);
    expect(f.events.itemCancelled).toHaveBeenCalledExactlyOnceWith(
      'item-0',
      f.items[0].updatedAt,
    );
  });

  it.each([
    OrderItemStatus.IN_PREPARATION,
    OrderItemStatus.READY,
    OrderItemStatus.DELIVERED,
    OrderItemStatus.CANCELLED,
  ])(
    'rechaza una unidad seleccionada %s sin alterar auditoría',
    async (status) => {
      const f = fixture([status]);
      const before = { ...f.items[0] };
      await expect(
        f.handler.execute(f.command(UserRole.ADMIN, ['item-0'])),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(f.items[0]).toEqual(before);
      expect(f.manager.save).not.toHaveBeenCalled();
      expect(f.events.itemCancelled).not.toHaveBeenCalled();
    },
  );

  it('rechaza identificadores ajenos o ausentes sin anular las unidades encontradas', async () => {
    const f = fixture();
    await expect(
      f.handler.execute(f.command(UserRole.ADMIN, ['item-0', 'other-item'])),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(f.items[0].status).toBe(OrderItemStatus.PENDING);
    expect(f.manager.save).not.toHaveBeenCalled();
  });

  it('rechaza atención cerrada sin escribir ni emitir', async () => {
    const f = fixture();
    f.session.closedAt = new Date();
    await expect(f.handler.execute(f.command())).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(f.manager.save).not.toHaveBeenCalled();
    expect(f.events.itemCancelled).not.toHaveBeenCalled();
  });

  it('publica la anulación únicamente tras confirmar la transacción', async () => {
    const f = fixture();
    let committed = false;
    vi.mocked(f.db.transaction).mockImplementation(async (action: any) => {
      const result = await action(f.manager);
      expect(f.events.itemCancelled).not.toHaveBeenCalled();
      committed = true;
      return result;
    });
    f.events.itemCancelled.mockImplementation(async () => {
      expect(committed).toBe(true);
    });
    await f.handler.execute(f.command());
    expect(f.events.itemCancelled).toHaveBeenCalledOnce();
  });

  it('no publica si la confirmación de la transacción falla', async () => {
    const f = fixture();
    vi.mocked(f.db.transaction).mockImplementation(async (action: any) => {
      await action(f.manager);
      throw new Error('commit failed');
    });
    await expect(f.handler.execute(f.command())).rejects.toThrow(
      'commit failed',
    );
    expect(f.events.itemCancelled).not.toHaveBeenCalled();
  });
});

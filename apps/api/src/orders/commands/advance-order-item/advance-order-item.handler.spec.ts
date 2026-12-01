import { ConflictException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { commandFixture } from '../../../../test/orders-unit.fixture.js';
import { UserRole } from '../../../users/enums/user-role.enum.js';
import { OrderItem } from '../../entities/order-item.entity.js';
import { OrderItemStatus } from '../../enums/order-item-status.enum.js';
import { type KitchenEvents } from '../../realtime/kitchen-events.service.js';
import { AdvanceOrderItemCommand } from './advance-order-item.command.js';
import { AdvanceOrderItemHandler } from './advance-order-item.handler.js';

function fixture(status: OrderItemStatus) {
  const base = commandFixture();
  const item = { id: 'item', orderId: 'order', status, deliveredAt: null };
  const itemRepo = {
    findOne: vi.fn().mockResolvedValue(item),
    findBy: vi.fn().mockImplementation(async () => [{
      orderId: 'order', status: item.status, unitPrice: '0.00',
    }]),
  };
  const getRepository = base.manager.getRepository.getMockImplementation()!;
  base.manager.getRepository.mockImplementation((entity) =>
    entity === OrderItem ? itemRepo : getRepository(entity),
  );
  const events = { itemStatusChanged: vi.fn().mockResolvedValue(undefined) };
  const handler = new AdvanceOrderItemHandler(
    base.db,
    events as unknown as KitchenEvents,
  );
  return { ...base, item, itemRepo, events, handler };
}

describe('AdvanceOrderItemHandler', () => {
  it.each([UserRole.ADMIN, UserRole.MOZO])(
    '%s entrega una unidad READY y registra su fecha',
    async (role) => {
      const f = fixture(OrderItemStatus.READY);
      const result = await f.handler.execute(
        new AdvanceOrderItemCommand('item', OrderItemStatus.DELIVERED, role),
      );
      expect(result).toMatchObject({
        id: 'item',
        status: OrderItemStatus.DELIVERED,
        deliveredAt: expect.any(Date),
      });
      expect(f.itemRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'item' },
        lock: { mode: 'pessimistic_write' },
      });
      expect(f.events.itemStatusChanged).toHaveBeenCalledWith('item');
    },
  );

  it.each([
    [OrderItemStatus.PENDING, OrderItemStatus.IN_PREPARATION],
    [OrderItemStatus.IN_PREPARATION, OrderItemStatus.READY],
  ])('COCINA avanza de %s a %s', async (from, to) => {
    const f = fixture(from);
    const result = await f.handler.execute(
      new AdvanceOrderItemCommand('item', to, UserRole.COCINA),
    );
    expect(result).toMatchObject({ status: to, deliveredAt: null });
    expect(f.events.itemStatusChanged).toHaveBeenCalledOnce();
  });

  it.each([UserRole.COCINA, UserRole.ATENCION, UserRole.CLIENTE])(
    'deniega la entrega a %s antes de abrir una transacción',
    async (role) => {
      const f = fixture(OrderItemStatus.READY);
      await expect(
        f.handler.execute(
          new AdvanceOrderItemCommand('item', OrderItemStatus.DELIVERED, role),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(f.db.transaction).not.toHaveBeenCalled();
      expect(f.manager.save).not.toHaveBeenCalled();
      expect(f.events.itemStatusChanged).not.toHaveBeenCalled();
    },
  );

  it.each([
    OrderItemStatus.PENDING,
    OrderItemStatus.IN_PREPARATION,
    OrderItemStatus.DELIVERED,
    OrderItemStatus.CANCELLED,
  ])('rechaza entregar una unidad %s sin alterarla', async (status) => {
    const f = fixture(status);
    await expect(
      f.handler.execute(
        new AdvanceOrderItemCommand(
          'item',
          OrderItemStatus.DELIVERED,
          UserRole.MOZO,
        ),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(f.item).toMatchObject({ status, deliveredAt: null });
    expect(f.manager.save).not.toHaveBeenCalled();
    expect(f.events.itemStatusChanged).not.toHaveBeenCalled();
  });

  it.each([OrderItemStatus.IN_PREPARATION, OrderItemStatus.READY])(
    'deniega al MOZO preparar una unidad hacia %s',
    async (status) => {
      const f = fixture(OrderItemStatus.PENDING);
      await expect(
        f.handler.execute(
          new AdvanceOrderItemCommand('item', status, UserRole.MOZO),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(f.db.transaction).not.toHaveBeenCalled();
    },
  );
});

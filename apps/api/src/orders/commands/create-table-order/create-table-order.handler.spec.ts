import { describe, expect, it, vi } from 'vitest';
import { DataSource } from 'typeorm';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { DiningTable } from '../../../dining/entities/dining-table.entity.js';
import { TableSession } from '../../../dining/entities/table-session.entity.js';
import { Product } from '../../../products/entities/product.entity.js';
import { ProductType } from '../../../products/enums/product-type.enum.js';
import { CatalogSnapshot } from '../../entities/catalog-snapshot.entity.js';
import { TableSessionCustomer } from '../../entities/table-session-customer.entity.js';
import { Payment } from '../../entities/payment.entity.js';
import { OrderItem } from '../../entities/order-item.entity.js';
import { CreateTableOrderCommand } from './create-table-order.command.js';
import { CreateTableOrderHandler } from './create-table-order.handler.js';

function fixture() {
  const product = { id: 'p', nombre: 'Menú', precio: '12.50', tipo: ProductType.MENU, disponible: true, deletedAt: null };
  const table = { findOne: vi.fn().mockResolvedValue({ id: 't' }) };
  const snapshot = { findOneBy: vi.fn().mockResolvedValue({ products: [product] }) };
  const session = { findOne: vi.fn().mockResolvedValue({ id: 's' }) };
  const customer = { findOneBy: vi.fn().mockResolvedValue(null) };
  const payment = { findOneBy: vi.fn().mockResolvedValue(null) };
  const builder = { where: vi.fn().mockReturnThis(), orderBy: vi.fn().mockReturnThis(), setLock: vi.fn().mockReturnThis(), getMany: vi.fn().mockResolvedValue([product]) };
  const manager = { save: vi.fn(), getRepository: vi.fn((entity) => entity === DiningTable ? table : entity === CatalogSnapshot ? snapshot : entity === Product ? { createQueryBuilder: () => builder } : entity === TableSession ? session : entity === TableSessionCustomer ? customer : entity === Payment ? payment : null) };
  const db = { transaction: (fn: (m: typeof manager) => unknown) => fn(manager) } as unknown as DataSource;
  const handler = new CreateTableOrderHandler(db);
  const command = new CreateTableOrderCommand('t', { snapshotId: 'snapshot', customerId: 'otro', items: [{ productId: 'p', quantity: 1 }] });
  return { handler, command, table, snapshot, customer, payment, builder, manager };
}

describe('CreateTableOrderHandler', () => {
  it('crea unidades pendientes con la auditoría de anulación vacía', async () => {
    const f = fixture();
    f.customer.findOneBy.mockResolvedValue({ id: 'otro' });
    f.manager.save.mockImplementation(async (_entity, value) => ({ id: 'new', ...value }));
    const result = await f.handler.execute(f.command);
    expect(result.order.items[0]).toMatchObject({
      status: 'PENDING', cancellationReason: null, cancelledAt: null, cancelledByUserId: null,
    });
    expect(f.manager.save).toHaveBeenCalledWith(OrderItem, expect.objectContaining({
      cancellationReason: null, cancelledAt: null, cancelledByUserId: null,
    }));
  });
  it('rechaza cliente ajeno a la atención sin guardar datos', async () => {
    const f = fixture();
    await expect(f.handler.execute(f.command)).rejects.toBeInstanceOf(BadRequestException);
    expect(f.customer.findOneBy).toHaveBeenCalledWith({ id: 'otro', tableSessionId: 's' });
    expect(f.manager.save).not.toHaveBeenCalled();
  });
  it('rechaza mesa inexistente sin guardar datos', async () => {
    const f = fixture(); f.table.findOne.mockResolvedValue(null);
    await expect(f.handler.execute(f.command)).rejects.toBeInstanceOf(NotFoundException);
    expect(f.manager.save).not.toHaveBeenCalled();
  });
  it('rechaza producto agotado sin guardar datos', async () => {
    const f = fixture(); f.builder.getMany.mockResolvedValue([]);
    await expect(f.handler.execute(f.command)).rejects.toBeInstanceOf(ConflictException);
    expect(f.manager.save).not.toHaveBeenCalled();
  });
});

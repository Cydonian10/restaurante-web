import { describe, it, expect, vi } from 'vitest';
import { DataSource } from 'typeorm';
import { Product } from '../../../products/entities/product.entity.js';
import { CatalogSnapshot } from '../../entities/catalog-snapshot.entity.js';
import { CreateCatalogSnapshotHandler } from './create-catalog-snapshot.handler.js';
import { CreateCatalogSnapshotCommand } from './create-catalog-snapshot.command.js';

describe('CreateCatalogSnapshotHandler', () => {
  it('guarda una instantánea con los datos del catálogo disponible', async () => {
    const find = vi
      .fn()
      .mockResolvedValue([
        {
          id: 'p',
          nombre: 'Menú',
          precio: '12.50',
          tipo: 'MENU',
          descripcion: null,
          imageUrl: null,
        },
      ]);
    const save = vi.fn().mockImplementation(async (v) => ({ id: 's', ...v }));
    const db = {
      getRepository: vi.fn((entity) =>
        entity === Product
          ? { find }
          : entity === CatalogSnapshot
            ? { save }
            : null,
      ),
    } as unknown as DataSource;
    const result = await new CreateCatalogSnapshotHandler(db).execute(
      new CreateCatalogSnapshotCommand(),
    );
    expect(find).toHaveBeenCalledOnce();
    expect(result.products).toEqual([
      {
        id: 'p',
        nombre: 'Menú',
        precio: '12.50',
        tipo: 'MENU',
        descripcion: null,
        imageUrl: null,
      },
    ]);
  });
});

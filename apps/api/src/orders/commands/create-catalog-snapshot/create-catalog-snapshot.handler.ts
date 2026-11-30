import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { DataSource, IsNull } from 'typeorm';
import { Product } from '../../../products/entities/product.entity.js';
import { CatalogSnapshot } from '../../entities/catalog-snapshot.entity.js';
import { CreateCatalogSnapshotCommand } from './create-catalog-snapshot.command.js';

@CommandHandler(CreateCatalogSnapshotCommand)
export class CreateCatalogSnapshotHandler implements ICommandHandler<CreateCatalogSnapshotCommand> {
  constructor(private readonly db: DataSource) {}
  async execute(_command: CreateCatalogSnapshotCommand) {
    const products = await this.db.getRepository(Product).find({
      where: { disponible: true, deletedAt: IsNull() },
      order: { tipo: 'ASC', nombre: 'ASC', id: 'ASC' },
    });
    return this.db.getRepository(CatalogSnapshot).save({
      products: products.map(
        ({ id, nombre, precio, tipo, descripcion, imageUrl }) => ({
          id,
          nombre,
          precio,
          tipo,
          descripcion,
          imageUrl,
        }),
      ),
    });
  }
}

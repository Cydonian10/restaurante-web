import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ProductType } from '../../products/enums/product-type.enum.js';

export interface SnapshotProduct {
  id: string;
  nombre: string;
  precio: string;
  tipo: ProductType;
  descripcion: string | null;
  imageUrl: string | null;
}

@Entity('order_catalog_snapshots')
export class CatalogSnapshot {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'jsonb' })
  products: SnapshotProduct[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

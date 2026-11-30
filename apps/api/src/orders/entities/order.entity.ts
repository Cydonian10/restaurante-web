import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { TableSession } from '../../dining/entities/table-session.entity.js';
import { TableSessionCustomer } from './table-session-customer.entity.js';
import { OrderItem } from './order-item.entity.js';

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'table_session_id', type: 'uuid' })
  tableSessionId: string;

  @ManyToOne(() => TableSession, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'table_session_id' })
  tableSession: Relation<TableSession>;

  @Column({ name: 'customer_id', type: 'uuid' })
  customerId: string;

  @ManyToOne(() => TableSessionCustomer, (customer) => customer.orders, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn([
    { name: 'customer_id', referencedColumnName: 'id' },
    { name: 'table_session_id', referencedColumnName: 'tableSessionId' },
  ])
  customer: Relation<TableSessionCustomer>;

  @OneToMany(() => OrderItem, (item) => item.order)
  items: Relation<OrderItem[]>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

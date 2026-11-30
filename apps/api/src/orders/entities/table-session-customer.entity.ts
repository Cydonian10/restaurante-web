import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  type Relation,
} from 'typeorm';
import { TableSession } from '../../dining/entities/table-session.entity.js';
import { Order } from './order.entity.js';

@Entity('table_session_customers')
@Unique('uq_table_session_customers_session_sequence', ['tableSessionId', 'sequence'])
@Unique('uq_table_session_customers_id_session', ['id', 'tableSessionId'])
@Check('chk_table_session_customers_sequence_positive', '"sequence" > 0')
export class TableSessionCustomer {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'table_session_id', type: 'uuid' })
  tableSessionId: string;

  @ManyToOne(() => TableSession, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'table_session_id' })
  tableSession: Relation<TableSession>;

  @Column({ type: 'integer' })
  sequence: number;

  @Column({ type: 'text', nullable: true })
  name: string | null;

  @OneToMany(() => Order, (order) => order.customer)
  orders: Relation<Order[]>;
}

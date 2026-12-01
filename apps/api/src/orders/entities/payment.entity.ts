import {
  Check,
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { TableSessionCustomer } from './table-session-customer.entity.js';
import { PaymentMethod } from '../enums/payment-method.enum.js';

@Entity('payments')
@Check('chk_payments_amount_positive', '"amount" > 0')
export class Payment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'table_session_customer_id', type: 'uuid' })
  tableSessionCustomerId: string;

  @OneToOne(() => TableSessionCustomer, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'table_session_customer_id' })
  tableSessionCustomer: Relation<TableSessionCustomer>;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  amount: string;

  @Column({ type: 'enum', enum: PaymentMethod, enumName: 'payment_method_enum' })
  method: PaymentMethod;

  @Column({ name: 'paid_at', type: 'timestamptz' })
  paidAt: Date;
}

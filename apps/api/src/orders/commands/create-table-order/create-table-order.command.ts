import { type CreateTableOrderDto } from '../../dtos/order.dto.js';
export class CreateTableOrderCommand {
  constructor(
    public readonly tableId: string,
    public readonly input: CreateTableOrderDto,
  ) {}
}

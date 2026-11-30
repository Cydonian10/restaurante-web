import { Command } from '@nestjs/cqrs';

export class SetUserActivityCommand extends Command<{
  id: string;
  isActive: boolean;
}> {
  constructor(
    public readonly id: string,
    public readonly actorId: string,
    public readonly isActive: boolean,
  ) {
    super();
  }
}

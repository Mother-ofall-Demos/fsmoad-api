import type { CreateResponseLogCommand } from './create-response-log.command.ts';

export interface CreateResponseLogUseCase {
    execute(command: CreateResponseLogCommand): Promise<void>;
}

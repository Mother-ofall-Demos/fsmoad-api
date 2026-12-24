import type { CreateRequestLogCommand } from './create-request-log.command.ts';

export interface CreateRequestLogUseCase {
    execute(command: CreateRequestLogCommand): Promise<void>;
}

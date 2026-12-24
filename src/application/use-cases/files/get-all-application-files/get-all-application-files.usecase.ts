import type { GetAllApplicationFilesCommand } from './get-all-application-files.command.ts';
import type { GetAllApplicationFilesResult } from './get-all-application-files.result.ts';

export interface GetAllApplicationFilesUseCase {
    execute(command: GetAllApplicationFilesCommand): Promise<GetAllApplicationFilesResult>;
}

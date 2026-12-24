import type { GetAllApplicationUploadsCommand } from './get-all-application-uploads.command.ts';
import type { GetAllApplicationUploadsResult } from './get-all-application-uploads.result.ts';

export interface GetAllApplicationUploadsUseCase {
    execute(command: GetAllApplicationUploadsCommand): Promise<GetAllApplicationUploadsResult>;
}

import type { GetFileByIdContentHeadersCommand } from './get-file-by-id-content-headers.command.ts';
import type { GetFileByIdContentHeadersResult } from './get-file-by-id-content-headers.result.ts';

export interface GetFileByIdContentHeadersUseCase {
    execute(command: GetFileByIdContentHeadersCommand): Promise<GetFileByIdContentHeadersResult>;
}

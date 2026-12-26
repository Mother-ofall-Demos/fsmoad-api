import { describe, expect, test } from 'vitest';

import { createFile } from '../../../test/helpers/factories/file.helper.ts';
import { createMockFilesRepository } from '../../../test/helpers/repositories/files.helper.ts';
import { createMockUploadSessionsRepository } from '../../../test/helpers/repositories/upload-sessions.helper.ts';
import { FileNameAlreadyExistsError } from '../../domain/errors/file.errors.ts';
import { assertFileNameAvailable } from './assert-file-name-available.ts';

describe('assertFileNameAvailable', () => {
    const file = createFile();

    test.each([undefined, file.id])(
        'checks both tables and forwards the excluded file ID (%s)',
        async (excludingId) => {
            // ARRANGE
            const filesRepository = createMockFilesRepository();
            const uploadSessionsRepository = createMockUploadSessionsRepository();

            // ACT
            const actual = assertFileNameAvailable(
                file,
                { filesRepository, uploadSessionsRepository },
                excludingId
            );

            // ASSERT
            await expect(actual).resolves.toBeUndefined();
        }
    );

    test.each([
        [true, false],
        [false, true],
        [true, true],
    ])('rejects a name used by files=%s or sessions=%s', async (fileExists, uploadExists) => {
        // ARRANGE
        const filesRepository = createMockFilesRepository();
        const uploadSessionsRepository = createMockUploadSessionsRepository();
        filesRepository.existsByName.mockResolvedValue(fileExists);
        uploadSessionsRepository.existsByName.mockResolvedValue(uploadExists);

        // ACT
        const actual = assertFileNameAvailable(file, { filesRepository, uploadSessionsRepository });

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(FileNameAlreadyExistsError);
    });

    test.each(['files', 'uploads'])('propagates %s lookup failures', async (source) => {
        // ARRANGE
        const filesRepository = createMockFilesRepository();
        const uploadSessionsRepository = createMockUploadSessionsRepository();
        const error = new Error('lookup failed');
        const repository = source === 'files' ? filesRepository : uploadSessionsRepository;
        repository.existsByName.mockRejectedValueOnce(error);

        // ACT
        const actual = assertFileNameAvailable(file, { filesRepository, uploadSessionsRepository });

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});

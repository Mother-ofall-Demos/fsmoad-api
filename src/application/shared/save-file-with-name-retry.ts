import { FileNameAlreadyExistsError } from '../../domain/errors/file.errors.ts';
import type { DigitsGeneratorPort } from '../../domain/ports/digits-generator.port.ts';
import type { UtcDatePort } from '../../domain/ports/utc-date.port.ts';
import { fitPathParameter } from '../../domain/shared/fit-path-parameter.ts';
import { failure, type Result, success } from '../../domain/shared/result.shared.ts';
import { Name } from '../../domain/value-objects/file/name.vo.ts';
import { FILE_NAME_ALREADY_EXISTS } from '../responses/files.responses.ts';

const MAX_SUFFIX_ATTEMPTS = 100;
const SUFFIX_DIGITS_COUNT = 4;

interface FileWithName {
    readonly name: Name;
    updateDetails(properties: { name: Name }, dependencies: { utcDateService: UtcDatePort }): void;
}

export async function saveFileWithNameRetry<TFile extends FileWithName>(
    file: TFile,
    autoConfigName: boolean,
    {
        digitsGenerator,
        utcDateService,
    }: { digitsGenerator: DigitsGeneratorPort; utcDateService: UtcDatePort },
    save: (file: TFile) => Promise<TFile>
): Promise<Result<TFile, typeof FILE_NAME_ALREADY_EXISTS>> {
    const baseName = file.name.value;
    let attempts = 0;

    for (;;) {
        try {
            return success(await save(file));
        } catch (error) {
            if (!(error instanceof FileNameAlreadyExistsError)) {
                throw error;
            }
            if (!autoConfigName || attempts >= MAX_SUFFIX_ATTEMPTS) {
                return failure(FILE_NAME_ALREADY_EXISTS);
            }

            attempts += 1;
            const suffix = `-${digitsGenerator.generate(SUFFIX_DIGITS_COUNT)}`;
            const name = Name.forWrite(fitPathParameter(baseName, suffix));
            file.updateDetails({ name }, { utcDateService });
        }
    }
}

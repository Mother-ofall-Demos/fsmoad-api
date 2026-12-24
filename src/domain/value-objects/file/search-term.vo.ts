import { FILE_SEARCH_TERM_SEPARATOR } from '../../constants/file.constants.ts';
import { FileSearchTermSchema } from '../../schemas/file/file.schema.ts';
import { ValueObject } from '../../shared/value-object.base.ts';
import type { Extension } from './extension.vo.ts';
import type { MimeType } from './mime-type.vo.ts';
import type { Name } from './name.vo.ts';
import type { Namespace } from './namespace.vo.ts';

interface SearchTermProperties {
    value: string;
}

export class SearchTerm extends ValueObject<SearchTermProperties> {
    private constructor(properties: SearchTermProperties) {
        super(properties);
    }

    static generate(
        name: Name,
        namespace: Namespace,
        mimeType: MimeType,
        extension: Extension
    ): SearchTerm {
        const value = [name.value, namespace.value, mimeType.value, extension.value].join(
            FILE_SEARCH_TERM_SEPARATOR
        );

        return new SearchTerm({ value });
    }

    static from(value: string): SearchTerm {
        if (!this.isValid(value)) {
            throw this.toDomainError('Invalid search term');
        }

        return new SearchTerm({ value });
    }

    static isValid(value: string): boolean {
        return FileSearchTermSchema.safeParse(value).success;
    }

    get value(): string {
        return this.properties.value;
    }
}

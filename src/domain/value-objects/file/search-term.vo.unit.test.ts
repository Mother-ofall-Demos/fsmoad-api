import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { Extension } from './extension.vo.ts';
import { MimeType } from './mime-type.vo.ts';
import { Name } from './name.vo.ts';
import { Namespace } from './namespace.vo.ts';
import { SearchTerm } from './search-term.vo.ts';

describe('SearchTerm', () => {
    test('joins searchable file metadata in order', () => {
        // ARRANGE
        // ACT
        const searchTerm = SearchTerm.generate(
            Name.from('annual-report'),
            Namespace.from('financial documents'),
            MimeType.from('application/pdf'),
            Extension.from('pdf')
        );

        // ASSERT
        expect(searchTerm.value).toBe('annual-report financial documents application/pdf pdf');
    });

    test('rehydrates a persisted search term and rejects an empty value', () => {
        // ARRANGE
        const value = 'annual-report documents application/pdf pdf';
        // ACT
        const actual = SearchTerm.isValid(value);

        // ASSERT
        expect(actual).toBe(true);
        expect(SearchTerm.from(value).value).toBe(value);
        expect(SearchTerm.isValid('')).toBe(false);
        expect(() => SearchTerm.from('')).toThrow(DomainError);
    });
});

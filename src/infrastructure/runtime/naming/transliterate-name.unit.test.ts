import { describe, expect, test } from 'vitest';

import { transliterateName } from './transliterate-name.ts';

describe('transliterateName', () => {
    test.each([
        ['Café déjà vu', 'cafe-deja-vu'],
        ['Привет мир', 'privet-mir'],
        ['中文', 'zhong-wen'],
        ['  Hello___WORLD...42  ', 'hello-world-42'],
        ['---a--__ !! b---', 'a-b'],
        ['Hello😀World', 'helloworld'],
        ['', ''],
        ['  ---  ', ''],
        ['😀', ''],
    ])('normalizes %s to %s', (input, expected) => {
        // ARRANGE
        // ACT
        const actual = transliterateName(input);

        // ASSERT
        expect(actual).toBe(expected);
    });
});

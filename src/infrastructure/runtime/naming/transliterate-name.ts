import { transliterate } from 'transliteration';

export function transliterateName(value: string): string {
    return transliterate(value)
        .toLowerCase()
        .replaceAll(/[^a-z0-9]+/g, '-')
        .replaceAll(/^-|-$/g, '');
}

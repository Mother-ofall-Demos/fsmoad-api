import { Readable } from 'node:stream';

import { describe, expect, test } from 'vitest';

import { createSuppressHeadBodyFixture } from '../../../test/helpers/http/hooks/suppress-head-body.helper.ts';

describe('suppress-head-body.hook', () => {
    test.each([
        ['string', '{"message":"é"}', '16'],
        ['buffer', Buffer.from([0x00, 0x80, 0xff]), '3'],
    ])('drops a %s payload and keeps its byte length', async (_label, payload, length) => {
        // ARRANGE
        const { headers, invoke } = createSuppressHeadBodyFixture();

        // ACT
        const actual = invoke(payload);

        // ASSERT
        await expect(actual).resolves.toBeNull();
        expect(headers.get('content-length')).toBe(length);
    });

    test('keeps a Content-Length the route already set', async () => {
        // ARRANGE
        const { headers, reply, invoke } = createSuppressHeadBodyFixture({
            'Content-Length': '9007199254740993',
        });

        // ACT
        const actual = invoke('{"error":true}');

        // ASSERT
        await expect(actual).resolves.toBeNull();
        expect(headers.get('content-length')).toBe('9007199254740993');
        expect(reply.header).not.toHaveBeenCalled();
    });

    test.each([
        ['null', null],
        ['undefined', undefined],
        ['stream', Readable.from([])],
    ])('drops a %s payload without inventing a length', async (_label, payload) => {
        // ARRANGE
        const { headers, reply, invoke } = createSuppressHeadBodyFixture();

        // ACT
        const actual = invoke(payload);

        // ASSERT
        await expect(actual).resolves.toBeNull();
        expect(headers.has('content-length')).toBe(false);
        expect(reply.header).not.toHaveBeenCalled();
    });
});

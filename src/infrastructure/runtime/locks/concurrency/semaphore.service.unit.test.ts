import { setImmediate } from 'node:timers/promises';

import { describe, expect, test } from 'vitest';

import { Semaphore } from './semaphore.service.ts';

describe('Semaphore', () => {
    test('grants an available permit and makes it available again on release', async () => {
        // ARRANGE
        const semaphore = new Semaphore();

        // ACT
        const actual = semaphore.acquire();

        // ASSERT
        await expect(actual).resolves.toBeUndefined();
        semaphore.release();
        await expect(semaphore.acquire()).resolves.toBeUndefined();
        semaphore.release();
    });

    test('grants one queued request per release in arrival order', async () => {
        // ARRANGE
        const semaphore = new Semaphore();
        // ACT
        const acquired: string[] = [];
        const requestPermit = (name: string) =>
            semaphore.acquire().then(() => {
                acquired.push(name);
            });

        await semaphore.acquire();
        const first = requestPermit('first');
        const second = requestPermit('second');
        await setImmediate();
        // ASSERT
        expect(acquired).toEqual([]);

        semaphore.release();
        const third = requestPermit('third');
        await setImmediate();
        expect(acquired).toEqual(['first']);

        semaphore.release();
        await setImmediate();
        expect(acquired).toEqual(['first', 'second']);

        semaphore.release();
        await setImmediate();
        expect(acquired).toEqual(['first', 'second', 'third']);

        await Promise.all([first, second, third]);
        semaphore.release();
    });
});

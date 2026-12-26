import { createDeferred } from './deferred.helper.ts';

/** Coordinate concurrent operations without depending on arbitrary timing delays. */
export function createBarrier() {
    const { promise, resolve } = createDeferred<void>();
    return { promise, release: resolve };
}

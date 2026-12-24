export interface ByteRange {
    start: bigint;
    end: bigint;
}

/**
 * Split a total size into contiguous ranges with inclusive starts and exclusive ends.
 * A zero total size returns no ranges.
 * @throws {RangeError} If the total size is negative or the maximum size is not positive.
 */
export function splitByteRanges(totalSizeBytes: bigint, maximumSizeBytes: bigint): ByteRange[] {
    if (totalSizeBytes < 0n) {
        throw new RangeError('Total size must be nonnegative');
    }
    if (maximumSizeBytes <= 0n) {
        throw new RangeError('Maximum size must be greater than zero');
    }

    const ranges: ByteRange[] = [];

    for (let start = 0n; start < totalSizeBytes; start += maximumSizeBytes) {
        let end = start + maximumSizeBytes;
        if (end > totalSizeBytes) {
            end = totalSizeBytes;
        }
        ranges.push({ start, end });
    }

    return ranges;
}

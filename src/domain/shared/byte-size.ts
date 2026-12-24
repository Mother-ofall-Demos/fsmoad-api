/** Numeric values are bytes; suffixes use binary multiples (1 KB = 1024 bytes). */
export type ByteSize = bigint | number | string;

// Supported units for byte size parsing, in ascending order.
// The array defines the order of units from bytes to exabytes.
// The order matters because it determines the multiplier for each unit.
const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB'];

/**
 * Parse exactly, without rounding large byte counts or silently accepting fractional bytes.
 * @param value The byte size to parse, as a bigint, number, or string.
 * @returns The parsed byte size as a bigint.
 * @throws {RangeError} If the value is not a nonnegative safe integer or a valid size string.
 *
 * @example
 * parseByteSize('1 KB'); // 1024n
 * parseByteSize(1024);   // 1024n
 * parseByteSize(1024n);  // 1024n
 * parseByteSize('1.5 MB'); // Throws RangeError
 */
export function parseByteSize(value: ByteSize): bigint {
    if (typeof value === 'bigint' && value >= 0n) {
        return value;
    }

    if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) {
        return BigInt(value);
    }

    if (typeof value !== 'string') {
        throw new RangeError('Byte size must be a nonnegative safe integer or a size string');
    }

    const match = /^(\d+)(?:\.(\d+))?\s*(B|[KMGTPE]I?B)?$/i.exec(value.trim());
    if (!match) {
        throw new RangeError(`Invalid byte size: ${value}`);
    }

    // Input: " 1.5 MB "
    // match[0]; // "1.5 MB" — complete match
    // match[1]; // "1"      — whole-number digits
    // match[2]; // "5"      — fractional digits
    // match[3]; // "MB"     — unit
    const [, whole, fraction = '', suffix = 'B'] = match;
    const unit = suffix.toUpperCase().replace('I', '');

    // Compute the multiplier for the unit and the scale for the fractional part.
    const multiplier = 1024n ** BigInt(units.indexOf(unit));

    // Compute the scale for the fractional part based on the number of digits after the decimal point.
    const scale = 10n ** BigInt(fraction.length);
    const scaledBytes = BigInt(`${whole}${fraction}`) * multiplier;
    if (scaledBytes % scale !== 0n) {
        throw new RangeError('Byte size must resolve to a whole number of bytes');
    }

    return scaledBytes / scale;
}

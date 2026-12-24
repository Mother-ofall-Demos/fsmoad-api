import { DomainError } from '../errors/domain.error.ts';

/** Compare data properties without introducing a Node dependency into the domain. */
function equalProperties(left: unknown, right: unknown): boolean {
    if (Object.is(left, right)) return true;
    if (left instanceof Date && right instanceof Date) {
        return Object.is(left.getTime(), right.getTime());
    }
    if (
        left === null ||
        right === null ||
        typeof left !== 'object' ||
        typeof right !== 'object' ||
        Object.getPrototypeOf(left) !== Object.getPrototypeOf(right)
    ) {
        return false;
    }
    if (Array.isArray(left) || Array.isArray(right)) {
        if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) {
            return false;
        }
    } else if (
        Object.getPrototypeOf(left) !== Object.prototype &&
        Object.getPrototypeOf(left) !== null
    ) {
        return false;
    }
    const leftValues = left as Record<PropertyKey, unknown>;
    const rightValues = right as Record<PropertyKey, unknown>;
    const keys = enumerableKeys(leftValues);
    return (
        keys.length === enumerableKeys(rightValues).length &&
        keys.every(
            (key) =>
                Object.hasOwn(rightValues, key) &&
                equalProperties(leftValues[key], rightValues[key])
        )
    );
}

function enumerableKeys(value: object): PropertyKey[] {
    return Reflect.ownKeys(value).filter((key) =>
        Object.prototype.propertyIsEnumerable.call(value, key)
    );
}

/** Properties are acyclic data records, arrays, primitives, and Dates; the copy is shallow frozen. */
export abstract class ValueObject<T extends object> {
    protected readonly properties: Readonly<T>;

    protected constructor(properties: T) {
        this.properties = Object.freeze({ ...properties });
    }

    public equals(other?: ValueObject<T>): boolean {
        return (
            other !== undefined &&
            this.constructor === other.constructor &&
            equalProperties(this.properties, other.properties)
        );
    }

    public toString(): string {
        return `${this.constructor.name}(${JSON.stringify(
            this.properties,
            (_key, value: unknown) => (typeof value === 'bigint' ? value.toString() : value)
        )})`;
    }

    protected static toDomainError(message: string): DomainError {
        return new DomainError(message);
    }
}

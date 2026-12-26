import { type Mock, vi } from 'vitest';

type Method = (...arguments_: never[]) => unknown;

export type MockPort<TPort> = {
    [Key in keyof TPort]: TPort[Key] extends Method ? Mock<TPort[Key]> : never;
};

/** Require every port method and create an independent, typed mock for each one. */
export function createMockPort<TPort>(methods: {
    [Key in keyof TPort]-?: TPort[Key] extends Method ? true : never;
}): MockPort<TPort> {
    return Object.fromEntries(
        Object.keys(methods).map((name) => [name, vi.fn()])
    ) as MockPort<TPort>;
}

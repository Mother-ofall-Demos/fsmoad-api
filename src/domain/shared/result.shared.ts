/** Expected application failures are values; unexpected failures remain exceptions. */
export type Result<T, E = string> =
    { readonly ok: true; readonly value: T } | { readonly ok: false; readonly reason: E };

export const success = <T, E = string>(value: T): Result<T, E> => ({ ok: true, value });

export const failure = <T = never, E = string>(reason: E): Result<T, E> => ({
    ok: false,
    reason,
});

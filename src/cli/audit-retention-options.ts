import { parseArgs } from 'node:util';

const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

export function auditRetentionOptions(arguments_: string[], now: Date) {
    const { values } = parseArgs({ args: arguments_, options: { apply: { type: 'boolean' } } });
    return {
        apply: values.apply === true,
        cutoff: new Date(now.getTime() - RETENTION_MS),
    };
}

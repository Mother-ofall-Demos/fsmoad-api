import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { vi } from 'vitest';

import { suppressHeadBodyHook } from '../../../../src/api/hooks/suppress-head-body.hook.ts';

export function createSuppressHeadBodyFixture(initialHeaders: Record<string, string> = {}) {
    const headers = new Map(
        Object.entries(initialHeaders).map(([name, value]) => [name.toLowerCase(), value])
    );
    const reply = {
        hasHeader: vi.fn((name: string) => headers.has(name.toLowerCase())),
        header: vi.fn((name: string, value: string) => headers.set(name.toLowerCase(), value)),
    };
    const invoke = (payload: unknown) =>
        suppressHeadBodyHook.call(
            {} as FastifyInstance,
            {} as FastifyRequest,
            reply as unknown as FastifyReply,
            payload
        );
    return { headers, reply, invoke };
}

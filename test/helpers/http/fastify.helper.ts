import type { FastifyReply } from 'fastify';
import { vi } from 'vitest';

export function createMockReply() {
    const reply = {
        request: { id: 'request-1' },
        code: vi.fn().mockReturnThis(),
        header: vi.fn().mockReturnThis(),
        headers: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnThis(),
    };
    return { reply, httpReply: reply as unknown as FastifyReply };
}

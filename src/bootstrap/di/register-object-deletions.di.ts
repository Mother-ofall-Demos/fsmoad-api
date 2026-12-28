import type { Cradle } from '@fastify/awilix';
import type { AwilixContainer } from 'awilix';
import type { FastifyInstance } from 'fastify';

import { removePendingObject } from '../../application/services/storage/remove-pending-object.ts';

export function registerObjectDeletions(container: AwilixContainer<Cradle>, app: FastifyInstance) {
    let timer: NodeJS.Timeout | undefined;
    let running: Promise<void> | undefined;
    let stopped = false;

    async function processNext(): Promise<void> {
        let delay = 5000;
        try {
            const result = await container.cradle.dbTransaction.execute(removePendingObject);
            if (result.ok && result.value) delay = 0;
        } catch (error) {
            app.log.error({ err: error }, 'Failed to process pending object deletions');
        }
        if (!stopped) schedule(delay);
    }

    function schedule(delay: number): void {
        timer = setTimeout(() => {
            running = processNext();
        }, delay).unref();
    }

    app.addHook('onReady', async () => schedule(0));
    app.addHook('preClose', async () => {
        stopped = true;
        clearTimeout(timer);
        await running;
    });
}

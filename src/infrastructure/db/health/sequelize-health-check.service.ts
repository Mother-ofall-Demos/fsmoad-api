import type { Sequelize } from 'sequelize';

import type { HealthCheckPort } from '../../../domain/ports/health-check.port.ts';

export class SequelizeHealthCheckService implements HealthCheckPort {
    private readonly dbInstance: Pick<Sequelize, 'authenticate'>;

    constructor({ dbInstance }: { dbInstance: Pick<Sequelize, 'authenticate'> }) {
        this.dbInstance = dbInstance;
    }

    public async check(): Promise<void> {
        // Execute a lightweight query without reading application tables or opening a transaction.
        await this.dbInstance.authenticate({ logging: false });
    }
}

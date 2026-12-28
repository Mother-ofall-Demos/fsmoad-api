import type { Sequelize } from 'sequelize';

import type { HealthCheckPort } from '../../../domain/ports/health-check.port.ts';
import {
    APPLICATION_TOKENS_TABLE,
    APPLICATIONS_TABLE,
    FILES_TABLE,
    PENDING_OBJECT_DELETIONS_TABLE,
    REQUEST_LOGS_TABLE,
    RESPONSE_LOGS_TABLE,
    UPLOAD_SESSION_FILE_CHUNKS_TABLE,
    UPLOAD_SESSIONS_TABLE,
    WORKSPACES_TABLE,
} from '../tables.ts';

export class SequelizeHealthCheckService implements HealthCheckPort {
    private readonly dbInstance: Pick<Sequelize, 'query'>;

    constructor({ dbInstance }: { dbInstance: Pick<Sequelize, 'query'> }) {
        this.dbInstance = dbInstance;
    }

    public async check(): Promise<void> {
        // PostgreSQL resolves every relation and column before planning the empty result.
        // This works with a fresh, migrated database and the connection's configured search path.
        await this.dbInstance.query(
            `SELECT a."reservedBytes", t."keyHash", w.slug, f."purgedAt",
                    u."partsOnDemand", u."filePublicationMetadata", c."totalCommittedOffset",
                    q."availableAt", r.details, s."statusCode"
             FROM "${APPLICATIONS_TABLE}" a, "${APPLICATION_TOKENS_TABLE}" t,
                  "${WORKSPACES_TABLE}" w, "${FILES_TABLE}" f, "${UPLOAD_SESSIONS_TABLE}" u,
                  "${UPLOAD_SESSION_FILE_CHUNKS_TABLE}" c, "${PENDING_OBJECT_DELETIONS_TABLE}" q,
                  "${REQUEST_LOGS_TABLE}" r, "${RESPONSE_LOGS_TABLE}" s
             WHERE FALSE`,
            { logging: false }
        );
    }
}

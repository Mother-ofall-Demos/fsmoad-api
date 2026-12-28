import { defineConfig, mergeConfig } from 'vitest/config';

import config from './vitest.config.ts';

// Adapters need their real infrastructure. Do not satisfy the unit gate by faking it.
// Pure mappers and error translation helpers remain in the unit coverage scope.
export default mergeConfig(
    config,
    defineConfig({
        test: {
            coverage: {
                exclude: [
                    'src/api/shared/plugin-names.ts',
                    'src/infrastructure/db/database.ts',
                    'src/infrastructure/db/repositories/**',
                    'src/infrastructure/db/locks/**',
                    'src/infrastructure/db/health/**',
                    'src/infrastructure/db/constraints/**',
                    'src/infrastructure/db/shared/sequelize-*.ts',
                    'src/infrastructure/db/shared/file-name-reservation.ts',
                    'src/infrastructure/storage/local/**',
                    'src/infrastructure/telemetry/file-log.transport.ts',
                    // Existing bootstrap code constructs infrastructure and reads process globals.
                    // See the unit-testing debt register in test/README.md.
                    'src/app.ts',
                    'src/build-app.ts',
                    'src/server.ts',
                    // This executable opens a real PostgreSQL pool. Its options are unit-tested
                    // and the pruning operation runs against the isolated integration database.
                    'src/bootstrap/audit-retention.ts',
                ],
            },
        },
    })
);

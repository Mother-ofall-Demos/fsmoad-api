import '../config/utc.config.ts';

import { auditRetentionOptions } from '../cli/audit-retention-options.ts';
import configuration from '../config/integrations/database/data.database.integrations.config.ts';
import { createDatabase } from '../infrastructure/db/database.ts';
import { pruneAuditLogs } from '../infrastructure/db/repositories/auditing/prune-audit-logs.ts';

const { apply, cutoff } = auditRetentionOptions(process.argv.slice(2), new Date());
const database = createDatabase({ ...configuration, logging: false });
try {
    const counts = await pruneAuditLogs(database, cutoff, apply);
    process.stdout.write(`${JSON.stringify({ dryRun: !apply, cutoff, ...counts })}\n`);
} finally {
    await database.close();
}

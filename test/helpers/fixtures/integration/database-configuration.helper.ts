import { writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { TestContext } from 'vitest';

import { createTemporaryDirectory } from '../../filesystem/temporary-directory.helper.ts';

export async function createDatabaseConfigurationFixture(
    context: TestContext,
    { mode, password, dotenv }: { mode: string; password?: string; dotenv?: string }
) {
    const directory = await createTemporaryDirectory(context, 'fsmoad-api-credentials-');
    if (dotenv !== undefined) await writeFile(path.join(directory, '.env'), dotenv);
    const environment: Record<string, string | undefined> = { ...process.env, NODE_ENV: mode };
    delete environment.POSTGRES_PASSWORD;
    if (password !== undefined) environment.POSTGRES_PASSWORD = password;
    return { directory, environment };
}

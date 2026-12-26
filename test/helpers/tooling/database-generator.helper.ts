import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { ESLint } from 'eslint';
import type { TestContext } from 'vitest';

import { createTemporaryDirectory } from '../filesystem/temporary-directory.helper.ts';

const projectRoot = path.resolve(import.meta.dirname, '../../..');
const linter = new ESLint({ cwd: projectRoot });

export async function createDatabaseGeneratorFixture(context: TestContext, script: string) {
    const directory = await createTemporaryDirectory(context, 'fsmoad-api-generation-', {
        canonical: true,
    });
    const manifest = JSON.parse(await readFile(path.join(projectRoot, 'package.json'), 'utf8')) as {
        scripts: Record<string, string>;
    };
    await mkdir(path.join(directory, 'scripts'));
    for (const filename of ['.sequelizerc.cjs', 'scripts/generate-database-file.js']) {
        await copyFile(path.join(projectRoot, filename), path.join(directory, filename));
    }
    await writeFile(
        path.join(directory, 'package.json'),
        JSON.stringify({ type: 'module', scripts: { [script]: manifest.scripts[script] } })
    );
    return { directory, projectRoot, linter };
}

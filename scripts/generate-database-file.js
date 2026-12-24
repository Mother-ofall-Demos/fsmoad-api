import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

import sequelizeOptions from '../.sequelizerc.cjs';

async function generate() {
    const { values, positionals } = parseArgs({
        options: { name: { type: 'string' } },
        allowPositionals: true,
    });

    // Reuse the CLI paths so generation and execution always target the same directories.
    const directories = new Map([
        ['migration', sequelizeOptions['migrations-path']],
        ['seeder', sequelizeOptions['seeders-path']],
    ]);
    const [kind] = positionals;
    const directory = directories.get(kind);
    if (positionals.length !== 1 || !directory) {
        throw new Error(
            'Usage: generate-database-file.js <migration|seeder> --name <kebab-case-name>'
        );
    }

    // Reject path separators and keep filenames predictable for Sequelize's migration history.
    if (!values.name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(values.name)) {
        throw new Error('--name must be a lowercase kebab-case name, such as create-files.');
    }

    // Match Sequelize CLI's UTC timestamp ordering while generating TypeScript ESM exports.
    const timestamp = new Date().toISOString().replaceAll(/\D/g, '').slice(0, 14);
    const filename = path.join(directory, `${timestamp}-${values.name}.ts`);
    const operation = kind === 'migration' ? 'schema changes' : 'seed data';
    const template = `import type { QueryInterface } from 'sequelize';

export async function up(_queryInterface: QueryInterface): Promise<void> {
    // Apply ${operation} here, awaiting every database operation.
}

export async function down(_queryInterface: QueryInterface): Promise<void> {
    // Reverse the ${operation} performed by up, awaiting every database operation.
}
`;

    await mkdir(directory, { recursive: true });
    // Never overwrite an existing migration or seeder when names and timestamps collide.
    await writeFile(filename, template, { flag: 'wx' });
    process.stdout.write(`Created ${kind}: ${path.relative(process.cwd(), filename)}\n`);
}

try {
    await generate();
} catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
}

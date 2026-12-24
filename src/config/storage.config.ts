import path from 'node:path';

import { parseByteSize } from '../domain/shared/byte-size.ts';
import type { EnvironmentConfig } from './environment.config.ts';

/** Configuration is fixed at startup; filesystem capacity is deliberately measured on every check. */
export class StorageConfig {
    public readonly path: string;
    public readonly quotaBytes: bigint | null;

    constructor(environment: EnvironmentConfig) {
        this.path = path.resolve(environment.STORAGE_PATH);
        this.quotaBytes =
            environment.STORAGE_QUOTA === '*' ? null : parseByteSize(environment.STORAGE_QUOTA);
    }
}

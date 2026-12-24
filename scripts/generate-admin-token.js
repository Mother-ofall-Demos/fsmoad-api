import { randomBytes } from 'node:crypto';

import {
    APPLICATION_TOKEN_KEY_CONSTANT_PREFIX,
    APPLICATION_TOKEN_KEY_HASH_BYTES_COUNT,
    APPLICATION_TOKEN_KEY_PARTS_STRING,
    APPLICATION_TOKEN_KEY_PREFIX_BYTES_COUNT,
    APPLICATION_TOKEN_KEY_SEPARATOR,
} from '../src/domain/constants/application-token.constants.ts';

const keyPrefix = randomBytes(APPLICATION_TOKEN_KEY_PREFIX_BYTES_COUNT).toString(
    APPLICATION_TOKEN_KEY_PARTS_STRING
);
const keySecret = randomBytes(APPLICATION_TOKEN_KEY_HASH_BYTES_COUNT).toString(
    APPLICATION_TOKEN_KEY_PARTS_STRING
);
const token = [`${APPLICATION_TOKEN_KEY_CONSTANT_PREFIX}-admin`, keyPrefix, keySecret].join(
    APPLICATION_TOKEN_KEY_SEPARATOR
);

process.stdout.write(`${token}\n`);

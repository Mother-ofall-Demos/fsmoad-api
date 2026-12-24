import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';

import type { UtcDatePort } from '../../../domain/ports/utc-date.port.ts';

// eslint-disable-next-line import/no-named-as-default-member -- Day.js exposes extend on its CommonJS default, not as a native ESM named export.
dayjs.extend(utc);

/** Returns the current UTC instant as a native Date. */
export class UtcDateService implements UtcDatePort {
    public now(): Date {
        return dayjs.utc().toDate();
    }
}

import { describe, expect, test, vi } from 'vitest';

import {
    createApplication,
    createApplicationProperties,
} from '../../../../test/helpers/factories/application.helper.ts';
import {
    APPLICATION_DEFAULT_QUOTA_BYTES,
    APPLICATION_MAX_BYTES,
} from '../../constants/application.constants.ts';
import { DomainError } from '../../errors/domain.error.ts';
import { Id } from '../../value-objects/application/id.vo.ts';
import { Name } from '../../value-objects/application/name.vo.ts';
import { QuotaBytes } from '../../value-objects/application/quota-bytes.vo.ts';
import { Status } from '../../value-objects/application/status.vo.ts';
import { Application } from './application.entity.ts';

describe('Application', () => {
    const identity = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';
    const instant = new Date('2026-11-07T10:00:00.000Z');

    test('creates an identity and empty accounting with one clock instant and the default quota', () => {
        // ARRANGE
        const now = vi.fn(() => instant);
        const generate = vi.fn(() => identity);
        const name = Name.from('Example');
        const status = Status.from('active');
        // ACT
        const application = Application.create(
            { name, status },
            { idGenerator: { generate }, utcDateService: { now } }
        );

        // ASSERT
        expect(application.id).toBeInstanceOf(Id);
        expect(application).toMatchObject({
            id: {
                value: identity,
            },
            name,
            status,
            createdAt: instant,
            updatedAt: instant,
            quotaBytes: {
                value: BigInt(APPLICATION_DEFAULT_QUOTA_BYTES),
            },
            usedBytes: {
                value: 0n,
            },
            reservedBytes: {
                value: 0n,
            },
        });
    });

    test('preserves an explicitly supplied quota, including zero', () => {
        // ARRANGE
        const quotaBytes = QuotaBytes.from(0n);
        // ACT
        const application = Application.create(
            { name: Name.from('Example'), status: Status.from('suspended'), quotaBytes },
            { idGenerator: { generate: () => identity }, utcDateService: { now: () => instant } }
        );
        // ASSERT
        expect(application.quotaBytes).toBe(quotaBytes);
    });

    test('rehydrates all persisted properties, including usage above a lowered quota', () => {
        // ARRANGE
        const properties = createApplicationProperties({
            name: 'Persisted',
            status: 'suspended',
            quotaBytes: '0',
            usedBytes: (APPLICATION_MAX_BYTES - 1n).toString(),
            reservedBytes: '1',
            updatedAt: new Date('2026-11-08T10:00:00.000Z'),
        });
        // ACT
        const application = Application.from(properties);
        // ASSERT
        expect(application).toMatchObject(properties);
    });

    test('rejects an overflowing sum of individually valid counters', () => {
        // ARRANGE
        // ACT
        const act = Application.from.bind(
            Application,
            createApplicationProperties({
                name: 'Overflow',
                quotaBytes: APPLICATION_MAX_BYTES.toString(),
                usedBytes: APPLICATION_MAX_BYTES.toString(),
                reservedBytes: '1',
            })
        );

        // ASSERT
        expect(act).toThrow(DomainError);
    });

    test('updates details of an application', () => {
        // ARRANGE
        const now = vi.fn(() => instant);
        const application = createApplication();
        const newName = Name.from('Updated Example');
        // ACT
        application.updateDetails({ name: newName }, { utcDateService: { now } });
        // ASSERT
        expect(application.name).toBe(newName);
    });

    test('check if an application is suspended', () => {
        // ARRANGE
        const application = createApplication({ status: 'suspended' });
        // ACT
        const actual = application.isSuspended();

        // ASSERT
        expect(actual).toBe(true);
    });

    test('check if an application is deleted', () => {
        // ARRANGE
        const application = createApplication({ status: 'deleted' });
        // ACT
        const actual = application.isDeleted();

        // ASSERT
        expect(actual).toBe(true);
    });
});

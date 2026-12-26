import type { Cradle } from '@fastify/awilix';
import { createContainer } from 'awilix';
import { describe, expect, test } from 'vitest';

import { registerServices } from '../../../bootstrap/di/register-services.di.ts';
import { Id } from '../../../domain/value-objects/id.vo.ts';
import { FileNameService } from './file-name.service.ts';

describe('FileNameService', () => {
    test('generates fresh valid UUIDs for object IDs', () => {
        // ARRANGE
        const service = new FileNameService();
        const first = service.generateObjectId();
        const second = service.generateObjectId();

        // ACT
        const actual = Id.isValid(first);

        // ASSERT
        expect(actual).toBe(true);
        expect(Id.isValid(second)).toBe(true);
        expect(second).not.toBe(first);
    });

    test('is registered as a singleton in Awilix', () => {
        // ARRANGE
        const container = createContainer<Cradle>();
        registerServices(container);

        // ACT
        const service = container.resolve('fileNameService');
        // ASSERT
        expect(service).toBeInstanceOf(FileNameService);
        expect(container.resolve('fileNameService')).toBe(service);
        expect(Id.isValid(service.generateObjectId())).toBe(true);
    });
});

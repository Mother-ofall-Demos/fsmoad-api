import { describe, expect, test, vi } from 'vitest';

import {
    createWorkspace,
    createWorkspaceProperties,
} from '../../../../test/helpers/factories/workspace.helper.ts';
import { DomainError } from '../../errors/domain.error.ts';
import { Id as ApplicationId } from '../../value-objects/application/id.vo.ts';
import { Description } from '../../value-objects/workspace/description.vo.ts';
import { Id } from '../../value-objects/workspace/id.vo.ts';
import { Name } from '../../value-objects/workspace/name.vo.ts';
import { Slug } from '../../value-objects/workspace/slug.vo.ts';
import { Title } from '../../value-objects/workspace/title.vo.ts';
import { Workspace } from './workspace.entity.ts';

describe('Workspace', () => {
    const identity = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';
    const createdAt = new Date('2026-11-07T10:00:00.000Z');
    const updatedAt = new Date('2026-11-07T10:00:01.000Z');
    const properties = {
        applicationId: ApplicationId.from('a6ad246a-b689-423f-a2f4-fb0f70c67ab9'),
        title: Title.from('My workspace'),
        description: Description.from('A workspace description'),
        name: Name.from('my-workspace'),
        slug: Slug.from('my-workspace'),
    };

    test('creates a workspace using the supplied generator and clock', () => {
        // ARRANGE
        const generate = vi.fn(() => identity.toUpperCase());
        const now = vi.fn().mockReturnValueOnce(createdAt).mockReturnValueOnce(updatedAt);
        // ACT
        const workspace = Workspace.create(properties, {
            idGenerator: { generate },
            utcDateService: { now },
        });

        // ASSERT
        expect(workspace.id).toBeInstanceOf(Id);
        expect(workspace).toMatchObject({
            ...properties,
            id: {
                value: identity,
            },
            createdAt,
            updatedAt,
        });
    });

    test('rehydrates all persisted properties', () => {
        // ARRANGE
        const persisted = createWorkspaceProperties({ createdAt, updatedAt });
        // ACT
        const workspace = Workspace.from(persisted);

        // ASSERT
        expect(workspace).toMatchObject(persisted);
    });

    test('rejects an invalid generated ID before reading the clock', () => {
        // ARRANGE
        const now = vi.fn(() => createdAt);
        // ACT
        const act = Workspace.create.bind(Workspace, properties, {
            idGenerator: { generate: () => 'invalid' },
            utcDateService: { now },
        });

        // ASSERT
        expect(act).toThrow(DomainError);
    });

    test('updates details on the same workspace while retaining identity, ownership, and creation time', () => {
        // ARRANGE
        const original = createWorkspace({ createdAt, updatedAt });
        const details = {
            title: Title.from('Updated title'),
            description: Description.from('Updated description'),
            name: Name.from('updated-name'),
            slug: Slug.from('updated-slug'),
        };
        const now = vi.fn(() => new Date('2026-11-09T10:00:00.000Z'));
        const originalId = original.id;
        const originalApplicationId = original.applicationId;
        // ACT
        const result = original.updateDetails(details, { utcDateService: { now } });

        // ASSERT
        expect(result).toBeUndefined();
        expect(original).toMatchObject({
            ...details,
            id: originalId,
            applicationId: originalApplicationId,
            createdAt,
            updatedAt: new Date('2026-11-09T10:00:00.000Z'),
        });
    });

    test('updates only the name and update timestamp on the same workspace', () => {
        // ARRANGE
        const workspace = createWorkspace({ createdAt, updatedAt });
        const id = workspace.id;
        const name = Name.from('renamed-workspace');
        const newInstant = new Date('2026-11-09T10:00:00.000Z');
        const now = vi.fn(() => newInstant);

        // ACT
        const actual = workspace.updateName({ name }, { utcDateService: { now } });

        // ASSERT
        expect(actual).toBeUndefined();
        expect(workspace).toMatchObject({
            ...properties,
            id,
            name,
            createdAt,
            updatedAt: newInstant,
        });
    });

    test('updates only the slug and update timestamp on the same workspace', () => {
        // ARRANGE
        const workspace = createWorkspace({ createdAt, updatedAt });
        const id = workspace.id;
        const slug = Slug.from('updated-workspace');
        const newInstant = new Date('2026-11-09T10:00:00.000Z');
        const now = vi.fn(() => newInstant);

        // ACT
        const actual = workspace.updateSlug({ slug }, { utcDateService: { now } });

        // ASSERT
        expect(actual).toBeUndefined();
        expect(workspace).toMatchObject({
            ...properties,
            id,
            slug,
            createdAt,
            updatedAt: newInstant,
        });
    });
});

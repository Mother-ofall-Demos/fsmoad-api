import type { IdGeneratorPort } from '../../ports/id-generator.port.ts';
import type { UtcDatePort } from '../../ports/utc-date.port.ts';
import type Entity from '../../shared/entity.base.ts';
import type { Id as ApplicationId } from '../../value-objects/application/id.vo.ts';
import type { Description } from '../../value-objects/workspace/description.vo.ts';
import { Id } from '../../value-objects/workspace/id.vo.ts';
import type { Name } from '../../value-objects/workspace/name.vo.ts';
import type { Slug } from '../../value-objects/workspace/slug.vo.ts';
import type { Title } from '../../value-objects/workspace/title.vo.ts';

export class Workspace implements Entity {
    private readonly _id: Id;
    private readonly _applicationId: ApplicationId;
    private _title: Title;
    private _description: Description;
    private _name: Name;
    private _slug: Slug;
    private readonly _createdAt: Date;
    private _updatedAt: Date;

    private constructor(properties: {
        id: Id;
        applicationId: ApplicationId;
        title: Title;
        description: Description;
        name: Name;
        slug: Slug;
        createdAt: Date;
        updatedAt: Date;
    }) {
        this._id = properties.id;
        this._applicationId = properties.applicationId;
        this._title = properties.title;
        this._description = properties.description;
        this._name = properties.name;
        this._slug = properties.slug;
        this._createdAt = properties.createdAt;
        this._updatedAt = properties.updatedAt;
    }

    static create(
        properties: {
            applicationId: ApplicationId;
            title: Title;
            description: Description;
            name: Name;
            slug: Slug;
        },
        dependencies: { idGenerator: IdGeneratorPort; utcDateService: UtcDatePort }
    ): Workspace {
        return new Workspace({
            id: Id.generate(dependencies.idGenerator),
            ...properties,
            createdAt: dependencies.utcDateService.now(),
            updatedAt: dependencies.utcDateService.now(),
        });
    }

    static from(properties: {
        id: Id;
        applicationId: ApplicationId;
        title: Title;
        description: Description;
        name: Name;
        slug: Slug;
        createdAt: Date;
        updatedAt: Date;
    }): Workspace {
        return new Workspace(properties);
    }

    updateDetails(
        details: { title: Title; description: Description; name: Name; slug: Slug },
        dependencies: { utcDateService: UtcDatePort }
    ): void {
        const updatedAt = dependencies.utcDateService.now();
        this._title = details.title;
        this._description = details.description;
        this._name = details.name;
        this._slug = details.slug;
        this._updatedAt = updatedAt;
    }

    updateName(details: { name: Name }, dependencies: { utcDateService: UtcDatePort }): void {
        const updatedAt = dependencies.utcDateService.now();
        this._name = details.name;
        this._updatedAt = updatedAt;
    }

    updateSlug(details: { slug: Slug }, dependencies: { utcDateService: UtcDatePort }): void {
        const updatedAt = dependencies.utcDateService.now();
        this._slug = details.slug;
        this._updatedAt = updatedAt;
    }

    get id(): Id {
        return this._id;
    }

    get applicationId(): ApplicationId {
        return this._applicationId;
    }

    get title(): Title {
        return this._title;
    }

    get description(): Description {
        return this._description;
    }

    get name(): Name {
        return this._name;
    }

    get slug(): Slug {
        return this._slug;
    }

    get createdAt(): Date {
        return this._createdAt;
    }

    get updatedAt(): Date {
        return this._updatedAt;
    }
}

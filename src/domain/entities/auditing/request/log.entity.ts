import type { IdGeneratorPort } from '../../../ports/id-generator.port.ts';
import type { UtcDatePort } from '../../../ports/utc-date.port.ts';
import type Entity from '../../../shared/entity.base.ts';
import type { Id as ApplicationId } from '../../../value-objects/application/id.vo.ts';
import type { Endpoint } from '../../../value-objects/auditing/endpoint.vo.ts';
import type { Method } from '../../../value-objects/auditing/method.vo.ts';
import type { Action } from '../../../value-objects/auditing/request/action.vo.ts';
import type { Details } from '../../../value-objects/auditing/request/details.vo.ts';
import { Id } from '../../../value-objects/auditing/request/id.vo.ts';
import type { RequestId } from '../../../value-objects/request-id.vo.ts';
import type { Application } from '../../application/application.entity.ts';

export class RequestLog implements Entity {
    private readonly _id: Id;
    private readonly _requestId: RequestId;
    private readonly _method: Method;
    private readonly _action: Action;
    private readonly _endpoint: Endpoint;
    private readonly _details: Details;
    private readonly _applicationId: ApplicationId | null;
    private readonly _timestamp: Date;

    // not in db
    private readonly _application: Application | null;

    private constructor(properties: {
        id: Id;
        requestId: RequestId;
        method: Method;
        action: Action;
        endpoint: Endpoint;
        details: Details;
        applicationId: ApplicationId | null;
        timestamp: Date;
        application: Application | null;
    }) {
        this._id = properties.id;
        this._requestId = properties.requestId;
        this._method = properties.method;
        this._action = properties.action;
        this._endpoint = properties.endpoint;
        this._details = properties.details;
        this._applicationId = properties.applicationId;
        this._timestamp = properties.timestamp;
        this._application = properties.application;
    }

    static create(
        properties: {
            requestId: RequestId;
            method: Method;
            action: Action;
            endpoint: Endpoint;
            details: Details;

            applicationId: ApplicationId | null;
        },
        dependencies: { idGenerator: IdGeneratorPort; utcDateService: UtcDatePort }
    ): RequestLog {
        return new RequestLog({
            id: Id.generate(dependencies.idGenerator),
            ...properties,
            timestamp: dependencies.utcDateService.now(),
            application: null,
        });
    }

    static from(properties: {
        id: Id;
        requestId: RequestId;
        method: Method;
        action: Action;
        endpoint: Endpoint;
        details: Details;
        applicationId: ApplicationId | null;
        timestamp: Date;
        application: Application | null;
    }): RequestLog {
        return new RequestLog(properties);
    }

    get id(): Id {
        return this._id;
    }

    get requestId(): RequestId {
        return this._requestId;
    }

    get method(): Method {
        return this._method;
    }

    get action(): Action {
        return this._action;
    }

    get endpoint(): Endpoint {
        return this._endpoint;
    }

    get details(): Details {
        return this._details;
    }

    get applicationId(): ApplicationId | null {
        return this._applicationId;
    }

    get timestamp(): Date {
        return this._timestamp;
    }

    get application(): Application | null {
        return this._application;
    }
}

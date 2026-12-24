import type { IdGeneratorPort } from '../../../ports/id-generator.port.ts';
import type { UtcDatePort } from '../../../ports/utc-date.port.ts';
import type Entity from '../../../shared/entity.base.ts';
import type { Id as ApplicationId } from '../../../value-objects/application/id.vo.ts';
import type { Endpoint } from '../../../value-objects/auditing/endpoint.vo.ts';
import type { Method } from '../../../value-objects/auditing/method.vo.ts';
import type { ContentLength } from '../../../value-objects/auditing/response/content-length.vo.ts';
import type { ContentType } from '../../../value-objects/auditing/response/content-type.vo.ts';
import { Id } from '../../../value-objects/auditing/response/id.vo.ts';
import type { Level } from '../../../value-objects/auditing/response/level.vo.ts';
import type { Message } from '../../../value-objects/auditing/response/message.vo.ts';
import type { ResponseTime } from '../../../value-objects/auditing/response/response-time.vo.ts';
import type { StatusCode } from '../../../value-objects/auditing/response/status-code.vo.ts';
import type { Id as FileId } from '../../../value-objects/file/id.vo.ts';
import type { RequestId } from '../../../value-objects/request-id.vo.ts';
import type { Id as WorkspaceId } from '../../../value-objects/workspace/id.vo.ts';
import type { Application } from '../../application/application.entity.ts';
import type { File } from '../../file/file.entity.ts';
import type { Workspace } from '../../workspace/workspace.entity.ts';

export class ResponseLog implements Entity {
    private readonly _id: Id;
    private readonly _requestId: RequestId;
    private readonly _applicationId: ApplicationId | null;
    private readonly _workspaceId: WorkspaceId | null;
    private readonly _fileId: FileId | null;
    private readonly _method: Method;
    private readonly _endpoint: Endpoint;
    private readonly _level: Level;
    private readonly _statusCode: StatusCode;
    private readonly _responseTime: ResponseTime;
    private readonly _contentLength: ContentLength;
    private readonly _contentType: ContentType;
    private readonly _message: Message;
    private readonly _timestamp: Date;

    // not in db
    private readonly _application: Application | null;
    private readonly _workspace: Workspace | null;
    private readonly _file: File | null;

    private constructor(properties: {
        id: Id;
        requestId: RequestId;
        applicationId: ApplicationId | null;
        workspaceId: WorkspaceId | null;
        fileId: FileId | null;
        method: Method;
        endpoint: Endpoint;
        level: Level;
        statusCode: StatusCode;
        responseTime: ResponseTime;
        contentLength: ContentLength;
        contentType: ContentType;
        message: Message;
        timestamp: Date;
        application: Application | null;
        workspace: Workspace | null;
        file: File | null;
    }) {
        this._id = properties.id;
        this._requestId = properties.requestId;
        this._applicationId = properties.applicationId;
        this._workspaceId = properties.workspaceId;
        this._fileId = properties.fileId;
        this._method = properties.method;
        this._endpoint = properties.endpoint;
        this._level = properties.level;
        this._statusCode = properties.statusCode;
        this._responseTime = properties.responseTime;
        this._contentLength = properties.contentLength;
        this._contentType = properties.contentType;
        this._message = properties.message;
        this._timestamp = properties.timestamp;
        this._application = properties.application;
        this._workspace = properties.workspace;
        this._file = properties.file;
    }

    static create(
        properties: {
            requestId: RequestId;
            applicationId: ApplicationId | null;
            workspaceId: WorkspaceId | null;
            fileId: FileId | null;
            method: Method;
            endpoint: Endpoint;
            level: Level;
            statusCode: StatusCode;
            responseTime: ResponseTime;
            contentLength: ContentLength;
            contentType: ContentType;
            message: Message;
        },
        dependencies: { idGenerator: IdGeneratorPort; utcDateService: UtcDatePort }
    ): ResponseLog {
        return new ResponseLog({
            id: Id.generate(dependencies.idGenerator),
            ...properties,
            timestamp: dependencies.utcDateService.now(),
            application: null,
            workspace: null,
            file: null,
        });
    }

    static from(properties: {
        id: Id;
        requestId: RequestId;
        applicationId: ApplicationId | null;
        workspaceId: WorkspaceId | null;
        fileId: FileId | null;
        method: Method;
        endpoint: Endpoint;
        level: Level;
        statusCode: StatusCode;
        responseTime: ResponseTime;
        contentLength: ContentLength;
        contentType: ContentType;
        message: Message;
        timestamp: Date;
        application: Application | null;
        workspace: Workspace | null;
        file: File | null;
    }): ResponseLog {
        return new ResponseLog(properties);
    }

    get id(): Id {
        return this._id;
    }

    get requestId(): RequestId {
        return this._requestId;
    }

    get applicationId(): ApplicationId | null {
        return this._applicationId;
    }

    get workspaceId(): WorkspaceId | null {
        return this._workspaceId;
    }

    get fileId(): FileId | null {
        return this._fileId;
    }

    get method(): Method {
        return this._method;
    }

    get endpoint(): Endpoint {
        return this._endpoint;
    }

    get level(): Level {
        return this._level;
    }

    get statusCode(): StatusCode {
        return this._statusCode;
    }

    get responseTime(): ResponseTime {
        return this._responseTime;
    }

    get contentLength(): ContentLength {
        return this._contentLength;
    }

    get contentType(): ContentType {
        return this._contentType;
    }

    get message(): Message {
        return this._message;
    }

    get timestamp(): Date {
        return this._timestamp;
    }

    get application(): Application | null {
        return this._application;
    }

    get workspace(): Workspace | null {
        return this._workspace;
    }

    get file(): File | null {
        return this._file;
    }
}

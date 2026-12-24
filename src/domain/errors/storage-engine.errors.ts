import { DomainError } from './domain.error.ts';

export class StorageEngineSimpleFileUploadEmptyFileError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super('The provided file is empty.');
        this.statusCode = 400;
    }
}

export class StorageEngineSimpleFileUploadExceedsMaxSizeError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super('The provided file exceeds the maximum allowed size. Maximum allowed size is 5 MiB.');
        this.statusCode = 413;
    }
}

export class StorageEngineSimpleFileUploadInvalidMultipartError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super('Invalid multipart payload.');
        this.statusCode = 400;
    }
}

export class StorageEngineSimpleFileUploadInvalidMultipartContentTypeError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super('Invalid multipart content type.');
        this.statusCode = 400;
    }
}

export class StorageEngineSimpleFileUploadMissingFileError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super('No file was provided for upload. Exactly one file is required.');
        this.statusCode = 400;
    }
}

export class StorageEngineSimpleFileUploadInvalidFileFieldError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super('Invalid file field.');
        this.statusCode = 400;
    }
}

export class StorageEngineSimpleFileUploadInvalidFileStreamError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super('Invalid file stream.');
        this.statusCode = 400;
    }
}

export class StorageEngineSimpleFileUploadFilesLimitExceededError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super(
            'The maximum number of uploaded files has been exceeded. Only one file could be uploaded per request.'
        );
        this.statusCode = 400;
    }
}

export class StorageEngineSimpleFileUploadFieldsLimitExceededError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super('Additional fields are not allowed.');
        this.statusCode = 400;
    }
}

export class StorageEngineSimpleFileUploadPartsLimitExceededError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super('Too many multipart parts submitted.');
        this.statusCode = 400;
    }
}

export class StorageEngineSimpleFileUploadMissingUploadError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super('No file was uploaded.');
        this.statusCode = 400;
    }
}

export class StorageEngineInvalidObjectNameError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super('Invalid object name format.');
        this.statusCode = 400;
    }
}

export class StorageEngineObjectNotFoundError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super('Object/file not found.');
        this.statusCode = 404;
    }
}

export class StorageEngineByteRangeExceedsMaxSizeError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super('The requested byte range exceeds the maximum allowed size of 5 MiB.');
        this.statusCode = 416;
    }
}

export class StorageEngineInvalidByteRangeError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super('The requested byte range is invalid or extends beyond the file content.');
        this.statusCode = 416;
    }
}

export class StorageEngineUploadPartsMissingError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super('Missing upload parts.');
        this.statusCode = 400;
    }
}

export class StorageEngineInvalidUploadPartCountError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super('The upload part count must be a positive integer of at most ten digits.');
        this.statusCode = 400;
    }
}

export class StorageEngineUploadMergePartsFailedError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super('Failed to merge upload parts.');
        this.statusCode = 500;
    }
}

export class StorageEngineInvalidMergedUploadFileError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super('Merged upload must be a regular file');
        this.statusCode = 500;
    }
}

export class StorageEngineReleasedUploadVerificationError extends DomainError {
    readonly statusCode: number;

    constructor() {
        super('Could not verify the released upload.');
        this.statusCode = 500;
    }
}

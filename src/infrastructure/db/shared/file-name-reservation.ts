import { Op, type WhereOptions } from 'sequelize';

import type { FileRecord } from '../../../domain/schemas/file/file.schema.ts';
import type { UploadSessionRecord } from '../../../domain/schemas/upload-session/upload-session.schema.ts';
import { FILE_STATUS } from '../../../domain/types/file/status.type.ts';
import { UPLOAD_SESSION_STATUS } from '../../../domain/types/upload-session/session-status.types.ts';

export const FILE_NAME_RESERVATION_WHERE: WhereOptions<FileRecord> = {
    status: { [Op.ne]: FILE_STATUS.FAILED },
    [Op.or]: [{ status: { [Op.ne]: FILE_STATUS.DELETED } }, { purgedAt: null }],
};

export const UPLOAD_SESSION_NAME_RESERVATION_WHERE: WhereOptions<UploadSessionRecord> = {
    status: {
        [Op.in]: [
            UPLOAD_SESSION_STATUS.CREATED,
            UPLOAD_SESSION_STATUS.UPLOADING,
            UPLOAD_SESSION_STATUS.COMMITTING,
            UPLOAD_SESSION_STATUS.COMPLETED,
        ],
    },
};

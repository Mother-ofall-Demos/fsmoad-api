import {
    FILE_CONTENT_DISPOSITION_DEFAULT_VALUE,
    FILE_CONTENT_FIXED_PART,
} from '../../domain/constants/storage-engine/file-content.constants.ts';

export function formatAttachmentContentDispositionHeader(
    fileName: string,
    disposition: string = FILE_CONTENT_DISPOSITION_DEFAULT_VALUE
): string {
    const encodedFileName = encodeURIComponent(fileName).replaceAll(
        /[!'()*]/g,
        (character) => `%${character.codePointAt(0)!.toString(16).toUpperCase()}`
    );

    return `${disposition}${FILE_CONTENT_FIXED_PART}${encodedFileName}`;
}

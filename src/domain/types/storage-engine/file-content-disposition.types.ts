export const FILE_CONTENT_DISPOSITION = {
    ATTACHMENT: 'attachment',
    INLINE: 'inline',
} as const;

export type FileContentDisposition =
    (typeof FILE_CONTENT_DISPOSITION)[keyof typeof FILE_CONTENT_DISPOSITION];

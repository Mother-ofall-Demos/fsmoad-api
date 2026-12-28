/** Zero-based inclusive byte positions; an omitted last byte selects up to 5 MiB. */
export interface FileContentByteRange {
    initialByte: bigint;
    lastByte?: bigint;
}

export type FileContentRangeRequest = FileContentByteRange | { suffixLength: bigint };

import type { FirmwareFile } from "./api";
import type { FirmwareInfo } from "./parse";

export interface Row {
    file: FirmwareFile;
    info: FirmwareInfo;
}

export type SortKey = "name" | "version" | "size" | "date";
export type SortDir = "asc" | "desc";

/** The direction a column starts in when first clicked: newest, highest and largest first. */
export const FIRST_DIR: Record<SortKey, SortDir> = { name: "asc", version: "desc", size: "desc", date: "desc" };

/** 7.4.10 after 7.4.9. */
function compareVersion(a: string, b: string): number {
    const pa = a.match(/\d+/g)?.map(Number) ?? [];
    const pb = b.match(/\d+/g)?.map(Number) ?? [];
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
        if (diff) return diff;
    }
    return 0;
}

const title = (row: Row) => row.info.model ?? row.file.vendor;
const byName = (a: Row, b: Row) =>
    title(a).localeCompare(title(b), undefined, { numeric: true }) ||
    a.file.name.localeCompare(b.file.name, undefined, { numeric: true });

const COMPARE: Record<SortKey, (a: Row, b: Row) => number> = {
    name: byName,
    version: (a, b) => compareVersion(a.info.version!, b.info.version!),
    size: (a, b) => a.file.size - b.file.size,
    date: (a, b) => a.file.modifiedAt.localeCompare(b.file.modifiedAt),
};

/** Files without a version stay at the bottom whichever way versions are sorted. */
export function sortRows(rows: Row[], key: SortKey, dir: SortDir): Row[] {
    const sign = dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
        if (key === "version" && (!a.info.version || !b.info.version)) {
            return (a.info.version ? 0 : 1) - (b.info.version ? 0 : 1) || byName(a, b);
        }
        return sign * COMPARE[key](a, b) || byName(a, b);
    });
}

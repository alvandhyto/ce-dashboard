import type { FirmwareFile } from "./api";
import type { FirmwareInfo } from "./parse";

export interface Row {
    file: FirmwareFile;
    info: FirmwareInfo;
}

export type SortKey = "newest" | "oldest" | "version-desc" | "version-asc" | "name" | "size";

export const SORT_OPTIONS: ReadonlyArray<{ value: SortKey; label: string }> = [
    { value: "newest", label: "Newest" },
    { value: "oldest", label: "Oldest" },
    { value: "version-desc", label: "Version ↓" },
    { value: "version-asc", label: "Version ↑" },
    { value: "name", label: "Name A–Z" },
    { value: "size", label: "Largest" },
];

/** 7.4.10 after 7.4.9; files without a version go last. */
function compareVersion(a?: string, b?: string): number {
    if (!a || !b) return a ? -1 : b ? 1 : 0;
    const pa = a.match(/\d+/g)!.map(Number);
    const pb = b.match(/\d+/g)!.map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
        if (diff) return diff;
    }
    return 0;
}

const byName = (a: Row, b: Row) => a.file.name.localeCompare(b.file.name, undefined, { numeric: true });

export function sortRows(rows: Row[], key: SortKey): Row[] {
    const sorted = [...rows];
    switch (key) {
        case "newest":
            return sorted.sort((a, b) => b.file.modifiedAt.localeCompare(a.file.modifiedAt));
        case "oldest":
            return sorted.sort((a, b) => a.file.modifiedAt.localeCompare(b.file.modifiedAt));
        case "version-desc":
            return sorted.sort((a, b) => {
                if (!a.info.version || !b.info.version) return compareVersion(a.info.version, b.info.version);
                return compareVersion(b.info.version, a.info.version) || byName(a, b);
            });
        case "version-asc":
            return sorted.sort((a, b) => compareVersion(a.info.version, b.info.version) || byName(a, b));
        case "name":
            return sorted.sort(byName);
        case "size":
            return sorted.sort((a, b) => b.file.size - a.file.size);
    }
}

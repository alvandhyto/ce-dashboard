export interface FirmwareFile {
    vendor: string;
    name: string;
    size: number;
    modifiedAt: string;
}

export const downloadUrl = (file: FirmwareFile) =>
    `/api/firmware/${encodeURIComponent(file.vendor)}/${encodeURIComponent(file.name)}`;

async function getJson<T>(url: string): Promise<T> {
    const response = await fetch(url);
    if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `HTTP ${response.status}`);
    }
    return (await response.json()) as T;
}

export const listFirmware = () =>
    getJson<{ files: FirmwareFile[] }>("/api/firmware").then((body) => body.files);

export function formatSize(bytes: number): string {
    const units = ["B", "KB", "MB", "GB"];
    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
        value /= 1024;
        unit++;
    }
    return `${value.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
}

export function formatDate(iso: string): string {
    return new Date(iso).toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

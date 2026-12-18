/**
 * Firmware store: list and download files kept on the server's disk. Read-only from the web;
 * files are put there by hand (scp/rsync).
 *
 * Files live in FIRMWARE_DIR, by default firmware/ in the app folder. It is gitignored, so
 * git pull and deploys leave it alone. One folder per vendor: <dir>/<vendor>/<file>. Hidden files are skipped.
 */
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { Router, type Request } from "express";

const APP_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = path.resolve(APP_DIR, process.env.FIRMWARE_DIR || "firmware");

export interface FirmwareFile {
    vendor: string;
    name: string;
    size: number;
    modifiedAt: string;
}

/** A vendor or file name: one path segment, no hidden files, nothing that climbs out. */
function safeSegment(value: unknown): string | null {
    if (typeof value !== "string") return null;
    if (!value || value.length > 255) return null;
    if (value.startsWith(".") || /[/\\\0]/.test(value)) return null;
    return value;
}

function filePath(req: Request): string | null {
    const vendor = safeSegment(req.params.vendor);
    const name = safeSegment(req.params.name);
    return vendor && name ? path.join(ROOT, vendor, name) : null;
}

async function regularFile(file: string) {
    const stat = await fs.stat(file).catch(() => null);
    return stat?.isFile() ? stat : null;
}

async function listAll(): Promise<FirmwareFile[]> {
    const vendors = await fs.readdir(ROOT, { withFileTypes: true }).catch(() => []);
    const files: FirmwareFile[] = [];

    for (const vendor of vendors) {
        if (!vendor.isDirectory() || vendor.name.startsWith(".")) continue;
        const dir = path.join(ROOT, vendor.name);
        for (const name of await fs.readdir(dir)) {
            if (name.startsWith(".")) continue;
            const stat = await regularFile(path.join(dir, name));
            if (!stat) continue;
            files.push({
                vendor: vendor.name,
                name,
                size: stat.size,
                modifiedAt: stat.mtime.toISOString(),
            });
        }
    }

    return files.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
}

export const firmwareRouter = Router();

firmwareRouter.get("/api/firmware", async (_req, res) => {
    res.json({ files: await listAll() });
});

firmwareRouter.get("/api/firmware/:vendor/:name", async (req, res) => {
    const file = filePath(req);
    if (!file || !(await regularFile(file))) {
        res.status(404).json({ error: "File not found" });
        return;
    }
    res.download(file, path.basename(file));
});

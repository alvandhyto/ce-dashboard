import { Download, HardDrive, RefreshCw, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { AppProps } from "../../core/types";
import { AppHeader } from "../../components/layout/AppHeader";
import { AppShell } from "../../components/layout/AppShell";
import { containerClass } from "../../components/layout/container";
import { AppIcon } from "../../components/ui/AppIcon";
import { IconButton } from "../../components/ui/Button";
import { Panel } from "../../components/ui/Panel";
import { Toast } from "../../components/ui/Toast";
import { useToast } from "../../hooks/useToast";
import { cn } from "../../lib/cn";
import {
    downloadUrl,
    formatDate,
    formatSize,
    listFirmware,
    type FirmwareFile,
} from "./api";
import { CompactSelect } from "./CompactSelect";
import { parseFirmware } from "./parse";
import { SORT_OPTIONS, sortRows, type Row, type SortKey } from "./sort";

const ALL = "";

const keyOf = (file: FirmwareFile) => `${file.vendor}/${file.name}`;

/** Tag filters, each shown only when some file carries one of its tags. */
const TAG_GROUPS = [
    { id: "os", label: "OS", all: "All OS", values: ["Bionic", "Trusty"] },
    { id: "wsm", label: "WSM", all: "WSM / Non-WSM", values: ["WSM", "Non-WSM"] },
] as const;

type TagFilters = Record<(typeof TAG_GROUPS)[number]["id"], string>;
const NO_TAGS: TagFilters = { os: ALL, wsm: ALL };

export default function FirmwareApp({ onBack }: AppProps) {
    const [files, setFiles] = useState<FirmwareFile[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState(ALL);
    const [query, setQuery] = useState("");
    const [model, setModel] = useState(ALL);
    const [tags, setTags] = useState<TagFilters>(NO_TAGS);
    const [sort, setSort] = useState<SortKey>("newest");
    const { toast, show, dismiss } = useToast();

    const refresh = useCallback(async () => {
        setLoading(true);
        try {
            setFiles(await listFirmware());
        } catch (error) {
            show("error", `Failed to load list: ${(error as Error).message}`);
        } finally {
            setLoading(false);
        }
    }, [show]);

    useEffect(() => {
        void refresh();
    }, [refresh]);

    const rows = useMemo<Row[]>(() => files.map((file) => ({ file, info: parseFirmware(file.name) })), [files]);

    const vendors = useMemo(() => [...new Set(files.map((file) => file.vendor))].sort(), [files]);

    const inVendor = useMemo(() => rows.filter(({ file }) => filter === ALL || file.vendor === filter), [rows, filter]);

    const models = useMemo(
        () =>
            [...new Set(inVendor.map(({ info }) => info.model).filter((m): m is string => !!m))].sort((a, b) =>
                a.localeCompare(b, undefined, { numeric: true }),
            ),
        [inVendor],
    );

    const tagGroups = useMemo(
        () => TAG_GROUPS.filter((group) => inVendor.some(({ info }) => info.tags?.some((t) => (group.values as readonly string[]).includes(t)))),
        [inVendor],
    );

    const shown = useMemo(() => {
        const needle = query.trim().toLowerCase();
        const matches = inVendor.filter(
            ({ file, info }) =>
                (model === ALL || info.model === model) &&
                TAG_GROUPS.every((group) => tags[group.id] === ALL || info.tags?.includes(tags[group.id])) &&
                (!needle ||
                    [file.name, info.model, info.version].some((text) => text?.toLowerCase().includes(needle))),
        );
        return sortRows(matches, sort);
    }, [inVendor, model, tags, query, sort]);

    const filtered = model !== ALL || tags.os !== ALL || tags.wsm !== ALL || query !== "";

    const pickVendor = (name: string) => {
        setFilter(name);
        setModel(ALL);
        setTags(NO_TAGS);
    };

    const totalSize = useMemo(() => shown.reduce((sum, { file }) => sum + file.size, 0), [shown]);

    return (
        <AppShell fillViewport>
            <AppHeader
                title="Firmware"
                subtitle="Firmware repository"
                icon={
                    <AppIcon accent="teal" size="sm">
                        <HardDrive className="h-5 w-5" />
                    </AppIcon>
                }
                onBack={onBack}
                width="default"
            />

            <main className={cn(containerClass("default"), "flex min-h-0 flex-1 flex-col py-6")}>
                <Panel
                    title={
                        <span>
                            Files{" "}
                            <span className="font-normal text-slate-500 dark:text-slate-400">
                                {shown.length} · {formatSize(totalSize)}
                            </span>
                        </span>
                    }
                    actions={
                        <IconButton label="Refresh" onClick={() => void refresh()}>
                            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
                        </IconButton>
                    }
                    subheader={
                        <div className="flex flex-col gap-3">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                                <div className="relative sm:w-64">
                                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="search"
                                        aria-label="Search"
                                        placeholder="Search"
                                        value={query}
                                        onChange={(event) => setQuery(event.target.value)}
                                        autoComplete="off"
                                        spellCheck={false}
                                        className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-400/25 dark:border-white/15 dark:bg-[#0F1218] dark:text-slate-100 dark:placeholder:text-slate-600 dark:focus:border-slate-400"
                                    />
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {[ALL, ...vendors].map((name) => (
                                        <button
                                            key={name || "all"}
                                            type="button"
                                            onClick={() => pickVendor(name)}
                                            aria-pressed={filter === name}
                                            className={cn(
                                                "h-8 cursor-pointer rounded-full border px-3 text-xs font-medium transition-colors",
                                                filter === name
                                                    ? "border-teal-700 bg-teal-700 text-white dark:border-teal-500/40 dark:bg-teal-500/20 dark:text-teal-300"
                                                    : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5",
                                            )}
                                        >
                                            {name || "All"}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                {models.length > 1 ? (
                                    <CompactSelect
                                        label="Model"
                                        value={model}
                                        options={[{ value: ALL, label: "All models" }, ...models.map((m) => ({ value: m, label: m }))]}
                                        onChange={setModel}
                                    />
                                ) : null}
                                {tagGroups.map((group) => (
                                    <CompactSelect
                                        key={group.id}
                                        label={group.label}
                                        value={tags[group.id]}
                                        options={[{ value: ALL, label: group.all }, ...group.values.map((v) => ({ value: v, label: v }))]}
                                        onChange={(value) => setTags((current) => ({ ...current, [group.id]: value }))}
                                    />
                                ))}
                                <CompactSelect label="Sort" value={sort} options={SORT_OPTIONS} onChange={setSort} />
                                {filtered ? (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setModel(ALL);
                                            setTags(NO_TAGS);
                                            setQuery("");
                                        }}
                                        className="h-9 cursor-pointer rounded-lg px-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
                                    >
                                        Reset
                                    </button>
                                ) : null}
                            </div>
                        </div>
                    }
                >
                    {shown.length === 0 ? (
                        <p className="px-5 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                            {loading ? "Loading" : files.length ? "No match" : "No firmware yet"}
                        </p>
                    ) : (
                        <ul className="divide-y divide-slate-200 dark:divide-white/10">
                            {shown.map(({ file, info }) => {
                                const key = keyOf(file);
                                return (
                                    <li key={key} className="flex items-center gap-4 px-5 py-3">
                                        <div className="min-w-0 flex-1">
                                            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                                    {info.model ?? file.vendor}
                                                </span>
                                                {info.version ? (
                                                    <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-teal-700 dark:bg-teal-500/10 dark:text-teal-400">
                                                        {info.version}
                                                    </span>
                                                ) : null}
                                                {info.tags?.map((tag) => (
                                                    <span
                                                        key={tag}
                                                        className="rounded-md border border-slate-200 px-1.5 py-0.5 text-xs font-medium text-slate-600 dark:border-white/10 dark:text-slate-300"
                                                    >
                                                        {tag}
                                                    </span>
                                                ))}
                                                {info.build ? (
                                                    <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                                                        build {info.build}
                                                    </span>
                                                ) : null}
                                            </p>
                                            <p className="mt-0.5 break-all font-mono text-xs text-slate-600 dark:text-slate-300">
                                                {file.name}
                                            </p>
                                            <p className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                                                <span className="tabular-nums">{formatSize(file.size)}</span>
                                                <span>{formatDate(file.modifiedAt)}</span>
                                            </p>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-1.5">
                                            <a
                                                href={downloadUrl(file)}
                                                download={file.name}
                                                aria-label="Download"
                                                title="Download"
                                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                                            >
                                                <Download className="h-4 w-4" />
                                            </a>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </Panel>
            </main>

            <Toast toast={toast} onDismiss={dismiss} />
        </AppShell>
    );
}

import { ArrowDown, ArrowUp, ArrowUpDown, Download, HardDrive, RefreshCw, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AppProps } from "../../core/types";
import { FormSection } from "../../components/configurator/FormSection";
import { AppHeader } from "../../components/layout/AppHeader";
import { AppShell } from "../../components/layout/AppShell";
import { containerClass } from "../../components/layout/container";
import { AppIcon } from "../../components/ui/AppIcon";
import { IconButton } from "../../components/ui/Button";
import { Panel } from "../../components/ui/Panel";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import { Toast } from "../../components/ui/Toast";
import { useToast } from "../../hooks/useToast";
import { cn } from "../../lib/cn";
import { downloadUrl, formatDate, formatSize, listFirmware, type FirmwareFile } from "./api";
import { parseFirmware } from "./parse";
import { FIRST_DIR, sortRows, type Row, type SortDir, type SortKey } from "./sort";

const ALL = "";

const keyOf = (file: FirmwareFile) => `${file.vendor}/${file.name}`;

/** Tag filters, each shown only when some file in view carries one of its tags. */
const TAG_GROUPS = [
    { id: "os", label: "OS", values: ["Bionic", "Trusty"] },
    { id: "wsm", label: "WSM", values: ["WSM", "Non-WSM"] },
] as const;

type TagFilters = Record<(typeof TAG_GROUPS)[number]["id"], string>;
const NO_TAGS: TagFilters = { os: ALL, wsm: ALL };

function countBy(rows: Row[], keyFor: (row: Row) => string | undefined) {
    const counts = new Map<string, number>();
    for (const row of rows) {
        const key = keyFor(row);
        if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts]
        .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
        .map(([value, count]) => ({ value, count }));
}

interface FilterListProps {
    label: string;
    allLabel: string;
    total: number;
    value: string;
    options: Array<{ value: string; count: number }>;
    onChange: (value: string) => void;
}

/** Single-choice list with a count per option, like a sidebar nav. */
function FilterList({ label, allLabel, total, value, options, onChange }: FilterListProps) {
    return (
        <div role="radiogroup" aria-label={label} className="-mx-2 space-y-0.5">
            {[{ value: ALL, count: total }, ...options].map((option) => {
                const active = value === option.value;
                return (
                    <button
                        key={option.value || "all"}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => onChange(option.value)}
                        className={cn(
                            "flex h-9 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2 text-left text-sm transition-colors",
                            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/50",
                            active
                                ? "bg-teal-50 font-medium text-teal-800 dark:bg-teal-500/10 dark:text-teal-300"
                                : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/5",
                        )}
                    >
                        <span className="truncate">{option.value || allLabel}</span>
                        <span
                            className={cn(
                                "text-xs tabular-nums",
                                active ? "text-teal-700 dark:text-teal-400" : "text-slate-400 dark:text-slate-500",
                            )}
                        >
                            {option.count}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}

interface SortHeaderProps {
    column: SortKey;
    sort: { key: SortKey; dir: SortDir };
    onSort: (key: SortKey) => void;
    align?: "left" | "right";
    className?: string;
    children: ReactNode;
}

function SortHeader({ column, sort, onSort, align = "left", className, children }: SortHeaderProps) {
    const active = sort.key === column;
    const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
    return (
        <th
            scope="col"
            aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
            className={cn("px-3 py-0 font-medium first:pl-5", className)}
        >
            <button
                type="button"
                onClick={() => onSort(column)}
                className={cn(
                    "group inline-flex h-10 cursor-pointer items-center gap-1.5 uppercase tracking-wide transition-colors",
                    "hover:text-slate-900 focus-visible:outline-none focus-visible:underline dark:hover:text-slate-100",
                    align === "right" && "flex-row-reverse",
                    active && "text-slate-900 dark:text-slate-100",
                )}
            >
                {children}
                <Icon
                    className={cn(
                        "h-3.5 w-3.5",
                        active ? "text-teal-700 dark:text-teal-400" : "opacity-0 group-hover:opacity-60",
                    )}
                />
            </button>
        </th>
    );
}

const PILL = "rounded-md px-1.5 py-0.5 text-xs font-medium";

export default function FirmwareApp({ onBack }: AppProps) {
    const [files, setFiles] = useState<FirmwareFile[]>([]);
    const [loading, setLoading] = useState(true);
    const [vendor, setVendor] = useState(ALL);
    const [model, setModel] = useState(ALL);
    const [tags, setTags] = useState<TagFilters>(NO_TAGS);
    const [query, setQuery] = useState("");
    const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: "date", dir: "desc" });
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
    const vendors = useMemo(() => countBy(rows, (row) => row.file.vendor), [rows]);
    const inVendor = useMemo(() => rows.filter((row) => vendor === ALL || row.file.vendor === vendor), [rows, vendor]);
    const models = useMemo(() => countBy(inVendor, (row) => row.info.model), [inVendor]);
    const tagGroups = useMemo(
        () =>
            TAG_GROUPS.filter((group) =>
                inVendor.some((row) => row.info.tags?.some((tag) => (group.values as readonly string[]).includes(tag))),
            ),
        [inVendor],
    );

    const shown = useMemo(() => {
        const needle = query.trim().toLowerCase();
        const matches = inVendor.filter(
            ({ file, info }) =>
                (model === ALL || info.model === model) &&
                TAG_GROUPS.every((group) => tags[group.id] === ALL || info.tags?.includes(tags[group.id])) &&
                (!needle || [file.name, info.model, info.version].some((text) => text?.toLowerCase().includes(needle))),
        );
        return sortRows(matches, sort.key, sort.dir);
    }, [inVendor, model, tags, query, sort]);

    const totalSize = useMemo(() => shown.reduce((sum, { file }) => sum + file.size, 0), [shown]);
    const filtered = vendor !== ALL || model !== ALL || tags.os !== ALL || tags.wsm !== ALL || query !== "";

    const pickVendor = (name: string) => {
        setVendor(name);
        setModel(ALL);
        setTags(NO_TAGS);
    };

    const reset = () => {
        pickVendor(ALL);
        setQuery("");
    };

    const onSort = (key: SortKey) =>
        setSort((current) =>
            current.key === key
                ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
                : { key, dir: FIRST_DIR[key] },
        );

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
                width="wide"
            />

            <main
                className={cn(
                    containerClass("wide"),
                    "grid min-h-0 flex-1 gap-6 py-4 sm:py-6 lg:grid-cols-[280px_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]",
                )}
            >
                <Panel
                    title="Filter"
                    actions={
                        filtered ? (
                            <button
                                type="button"
                                onClick={reset}
                                className="cursor-pointer text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
                            >
                                Reset
                            </button>
                        ) : null
                    }
                    className="lg:flex-none"
                    bodyClassName="divide-y divide-slate-200 dark:divide-white/10"
                >
                    <FormSection title="Vendor">
                        <FilterList
                            label="Vendor"
                            allLabel="All vendors"
                            total={rows.length}
                            value={vendor}
                            options={vendors}
                            onChange={pickVendor}
                        />
                    </FormSection>

                    {vendor !== ALL && models.length > 1 ? (
                        <FormSection title="Model">
                            <FilterList
                                label="Model"
                                allLabel="All models"
                                total={inVendor.length}
                                value={model}
                                options={models}
                                onChange={setModel}
                            />
                        </FormSection>
                    ) : null}

                    {vendor !== ALL && tagGroups.length ? (
                        <FormSection title="Versa">
                            {tagGroups.map((group) => (
                                <SegmentedControl
                                    key={group.id}
                                    name={`fw-${group.id}`}
                                    label={group.label}
                                    value={tags[group.id]}
                                    options={[
                                        { value: ALL, label: "All" },
                                        ...group.values.map((value) => ({ value, label: value })),
                                    ]}
                                    onChange={(value) => setTags((current) => ({ ...current, [group.id]: value }))}
                                />
                            ))}
                        </FormSection>
                    ) : null}
                </Panel>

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
                        <>
                            <div className="relative w-40 sm:w-60">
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
                            <IconButton label="Refresh" onClick={() => void refresh()}>
                                <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
                            </IconButton>
                        </>
                    }
                    className="min-h-[60vh] lg:min-h-0"
                >
                    {shown.length === 0 ? (
                        <p className="px-5 py-16 text-center text-sm text-slate-500 dark:text-slate-400">
                            {loading ? "Loading" : files.length ? "No match" : "No firmware yet"}
                        </p>
                    ) : (
                        <table className="w-full text-sm">
                            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500 dark:border-white/10 dark:bg-[#11151C] dark:text-slate-400">
                                <tr>
                                    <SortHeader column="name" sort={sort} onSort={onSort}>
                                        Firmware
                                    </SortHeader>
                                    <SortHeader column="version" sort={sort} onSort={onSort}>
                                        Version
                                    </SortHeader>
                                    <SortHeader
                                        column="size"
                                        sort={sort}
                                        onSort={onSort}
                                        align="right"
                                        className="hidden text-right md:table-cell"
                                    >
                                        Size
                                    </SortHeader>
                                    <SortHeader column="date" sort={sort} onSort={onSort} className="hidden md:table-cell">
                                        Added
                                    </SortHeader>
                                    <th scope="col" className="w-14 pr-5">
                                        <span className="sr-only">Download</span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                                {shown.map(({ file, info }) => (
                                    <tr
                                        key={keyOf(file)}
                                        className="transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                                    >
                                        <td className="py-3 pl-5 pr-3">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className="font-semibold text-slate-900 dark:text-slate-100">
                                                    {info.model ?? file.vendor}
                                                </span>
                                                {info.tags?.map((tag) => (
                                                    <span
                                                        key={tag}
                                                        className={cn(
                                                            PILL,
                                                            "bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300",
                                                        )}
                                                    >
                                                        {tag}
                                                    </span>
                                                ))}
                                            </div>
                                            <p className="mt-1 break-all font-mono text-xs text-slate-500 dark:text-slate-400">
                                                {file.name}
                                            </p>
                                            <p className="mt-1 text-xs text-slate-500 md:hidden dark:text-slate-400">
                                                {formatSize(file.size)} · {formatDate(file.modifiedAt)}
                                            </p>
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-3 align-middle">
                                            {info.version ? (
                                                <span
                                                    className={cn(
                                                        PILL,
                                                        "bg-teal-50 font-semibold tabular-nums text-teal-700 dark:bg-teal-500/10 dark:text-teal-400",
                                                    )}
                                                >
                                                    {info.version}
                                                </span>
                                            ) : (
                                                <span className="text-slate-400">–</span>
                                            )}
                                            {info.build ? (
                                                <p className="mt-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                                                    build {info.build}
                                                </p>
                                            ) : null}
                                        </td>
                                        <td className="hidden whitespace-nowrap px-3 py-3 text-right tabular-nums text-slate-600 md:table-cell dark:text-slate-300">
                                            {formatSize(file.size)}
                                        </td>
                                        <td className="hidden whitespace-nowrap px-3 py-3 text-slate-600 md:table-cell dark:text-slate-300">
                                            {formatDate(file.modifiedAt)}
                                        </td>
                                        <td className="py-3 pr-5 text-right">
                                            <a
                                                href={downloadUrl(file)}
                                                download={file.name}
                                                aria-label={`Download ${file.name}`}
                                                title="Download"
                                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:border-teal-600 hover:bg-teal-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/50 dark:border-white/10 dark:text-slate-300 dark:hover:border-teal-500 dark:hover:bg-teal-600"
                                            >
                                                <Download className="h-4 w-4" />
                                            </a>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </Panel>
            </main>

            <Toast toast={toast} onDismiss={dismiss} />
        </AppShell>
    );
}

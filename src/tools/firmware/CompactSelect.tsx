import { ChevronDown } from "lucide-react";
import { cn } from "../../lib/cn";

interface CompactSelectProps<T extends string> {
    label: string;
    value: NoInfer<T>;
    options: ReadonlyArray<{ value: T; label: string }>;
    onChange: (value: NoInfer<T>) => void;
}

/** Toolbar-sized native select; the label is for screen readers, the options say what it is. */
export function CompactSelect<T extends string>({ label, value, options, onChange }: CompactSelectProps<T>) {
    return (
        <div className="relative">
            <select
                aria-label={label}
                title={label}
                value={value}
                onChange={(event) => onChange(event.target.value as T)}
                className={cn(
                    "h-9 cursor-pointer appearance-none rounded-lg border bg-white pl-3 pr-8 text-sm transition-colors",
                    "focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-400/25",
                    "dark:bg-[#0F1218] dark:[color-scheme:dark] dark:focus:border-slate-400",
                    value === options[0]?.value
                        ? "border-slate-300 text-slate-700 dark:border-white/15 dark:text-slate-300"
                        : "border-teal-600 text-teal-800 dark:border-teal-500/60 dark:text-teal-300",
                )}
            >
                {options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
            <ChevronDown
                aria-hidden
                className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            />
        </div>
    );
}

import { cn } from "../../lib/cn";

interface PortPickerProps {
    /** Every port of the model, in order. */
    ports: readonly string[];
    /** The WAN port, shown but not selectable. */
    wanPort: string;
    selected: readonly string[];
    onChange: (next: string[]) => void;
}

/** Picks the ports that join the LAN bridge. */
export function PortPicker({ ports, wanPort, selected, onChange }: PortPickerProps) {
    // Kept in the model's port order, whatever order they were clicked in.
    const toggle = (name: string) =>
        onChange(ports.filter((port) => (port === name ? !selected.includes(port) : selected.includes(port))));

    return (
        <div>
            <p className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">LAN ports</p>
            <div className="flex flex-wrap gap-2">
                {ports.map((name) => {
                    const wan = name === wanPort;
                    const on = selected.includes(name);
                    return (
                        <button
                            key={name}
                            type="button"
                            disabled={wan}
                            aria-pressed={on}
                            onClick={() => toggle(name)}
                            title={wan ? "WAN port" : undefined}
                            className={cn(
                                "h-8 rounded-md border px-2.5 font-mono text-xs transition-colors",
                                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60",
                                wan
                                    ? "cursor-not-allowed border-dashed border-slate-300 text-slate-400 dark:border-white/10 dark:text-slate-600"
                                    : on
                                      ? "border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900"
                                      : "border-slate-300 text-slate-700 hover:border-slate-400 dark:border-white/15 dark:text-slate-300 dark:hover:border-slate-500",
                            )}
                        >
                            {name}
                            {wan ? " · WAN" : ""}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

/**
 * Per-app accent colours.
 *
 * Tailwind only generates classes it can find as complete strings in the source,
 * so every class is written out in full here instead of being built from a name.
 */
export type Accent = "blue" | "rose" | "amber" | "violet" | "teal" | "cobalt" | "graphite";

interface AccentStyles {
    /** Solid fill for primary buttons. */
    solid: string;
    /** Soft tile behind an icon. */
    tile: string;
    /** Icon or text colour. */
    text: string;
    /** SVG stroke. */
    stroke: string;
    /** Surface of a highlighted ("active") card. */
    activeCard: string;
}

export const ACCENTS: Record<Accent, AccentStyles> = {
    blue: {
        solid: "bg-blue-600 text-white hover:bg-blue-700 focus-visible:ring-blue-500/50",
        tile: "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400",
        text: "text-blue-600 dark:text-blue-400",
        stroke: "stroke-blue-500",
        activeCard:
            "border-blue-300 bg-blue-50/60 dark:border-blue-500/40 dark:bg-blue-500/10",
    },
    rose: {
        solid: "bg-rose-600 text-white hover:bg-rose-700 focus-visible:ring-rose-500/50",
        tile: "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400",
        text: "text-rose-600 dark:text-rose-400",
        stroke: "stroke-rose-500",
        activeCard:
            "border-rose-300 bg-rose-50/60 dark:border-rose-500/40 dark:bg-rose-500/10",
    },
    violet: {
        solid: "bg-violet-600 text-white hover:bg-violet-700 focus-visible:ring-violet-500/50",
        tile: "bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-400",
        text: "text-violet-600 dark:text-violet-400",
        stroke: "stroke-violet-500",
        activeCard:
            "border-violet-300 bg-violet-50/60 dark:border-violet-500/40 dark:bg-violet-500/10",
    },
    // teal-700 rather than 600 for the solid fill, for the same reason as amber below.
    teal: {
        solid: "bg-teal-700 text-white hover:bg-teal-800 focus-visible:ring-teal-500/50",
        tile: "bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-400",
        text: "text-teal-700 dark:text-teal-400",
        stroke: "stroke-teal-600",
        activeCard:
            "border-teal-300 bg-teal-50/60 dark:border-teal-500/40 dark:bg-teal-500/10",
    },
    // amber-700 rather than 600 for the solid fill: white on amber-600 fails WCAG AA.
    amber: {
        solid: "bg-amber-700 text-white hover:bg-amber-800 focus-visible:ring-amber-500/50",
        tile: "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400",
        text: "text-amber-700 dark:text-amber-400",
        stroke: "stroke-amber-500",
        activeCard:
            "border-amber-300 bg-amber-50/60 dark:border-amber-500/40 dark:bg-amber-500/10",
    },
    // BCA's logo blue (#0060af). Not a Tailwind colour, so it is written as arbitrary values.
    cobalt: {
        solid: "bg-[#0060af] text-white hover:bg-[#004d8c] focus-visible:ring-[#0060af]/50",
        tile: "bg-[#0060af]/10 text-[#0060af] dark:bg-[#0060af]/20 dark:text-[#5ea3e6]",
        text: "text-[#0060af] dark:text-[#5ea3e6]",
        stroke: "stroke-[#0060af]",
        activeCard:
            "border-[#0060af]/40 bg-[#0060af]/5 dark:border-[#0060af]/50 dark:bg-[#0060af]/15",
    },
    // MikroTik's logo grey (#293239). Too dark to read on the dark theme, so dark mode uses a light grey.
    graphite: {
        solid: "bg-[#293239] text-white hover:bg-[#1b2126] focus-visible:ring-[#293239]/50",
        tile: "bg-[#293239]/10 text-[#293239] dark:bg-white/10 dark:text-[#b8c2cc]",
        text: "text-[#293239] dark:text-[#b8c2cc]",
        stroke: "stroke-[#293239] dark:stroke-[#b8c2cc]",
        activeCard:
            "border-[#293239]/40 bg-[#293239]/5 dark:border-white/25 dark:bg-white/5",
    },
};

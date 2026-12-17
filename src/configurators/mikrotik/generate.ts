import { findUnresolvedPlaceholders, renderTemplate } from "../../lib/placeholders";
import { buildReplacements, checkPlan, outputFileName, type MikrotikOptions, type MikrotikValues } from "./definition";

export interface GenerateResult {
    content: string;
    filename: string;
    /** Things worth a second look. The script is still produced. */
    warnings: string[];
}

/** Template in, RouterOS script out. */
export function generateMikrotikConfig(
    template: string,
    values: MikrotikValues,
    options: MikrotikOptions,
): GenerateResult {
    const content = renderTemplate(template, buildReplacements(values, options));
    const unresolved = findUnresolvedPlaceholders(content);
    return {
        content,
        filename: outputFileName(values.hostname),
        warnings: [
            ...checkPlan(values, options),
            ...(unresolved.length > 0
                ? [`The template still contains unfilled placeholders: ${unresolved.join(", ")}`]
                : []),
        ],
    };
}

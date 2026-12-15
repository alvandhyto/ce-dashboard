import { findUnresolvedPlaceholders, renderTemplate } from "../../lib/placeholders";
import { buildReplacements, outputFileName, type RodamasValues } from "./definition";

export interface GenerateResult {
    content: string;
    filename: string;
    /** Things worth a second look. The config is still produced. */
    warnings: string[];
}

/** Template in, config out. */
export function generateRodamasConfig(template: string, values: RodamasValues): GenerateResult {
    const content = renderTemplate(template, buildReplacements(values));
    const unresolved = findUnresolvedPlaceholders(content);
    return {
        content,
        filename: outputFileName(values.hostname),
        warnings:
            unresolved.length > 0 ? [`The template still contains unfilled placeholders: ${unresolved.join(", ")}`] : [],
    };
}

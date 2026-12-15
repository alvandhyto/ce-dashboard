import { ConfigPreview } from "../../components/configurator/ConfigPreview";
import { ConfiguratorLayout } from "../../components/configurator/ConfiguratorLayout";
import { FieldGrid } from "../../components/configurator/FieldGrid";
import { FormSection } from "../../components/configurator/FormSection";
import { TemplateStatus } from "../../components/configurator/TemplateStatus";
import type { AppProps } from "../../core/types";
import { useConfigForm } from "../../hooks/useConfigForm";
import { useGenerator } from "../../hooks/useGenerator";
import { useTemplates } from "../../hooks/useTemplates";
import { classifyFortiOSLine } from "../../lib/syntax";

import {
    FIELDS,
    INITIAL_VALUES,
    TEMPLATE_FILE,
    TEMPLATE_URL,
    outputFileName,
    type BcaOptions,
} from "./definition";
import { generateBcaConfig } from "./generate";

interface GeneratedConfig {
    content: string;
    filename: string;
}

/** A module-level constant, so the form isn't handed a new context on every render. */
const CONTEXT: BcaOptions = {};
const TEMPLATE_URLS = [TEMPLATE_URL];

export default function BcaConfigurator({ onBack }: AppProps) {
    const form = useConfigForm({
        initialValues: INITIAL_VALUES,
        fields: FIELDS,
        context: CONTEXT,
    });
    const {
        status: templateStatus,
        template,
        error: templateError,
        retry,
    } = useTemplates(TEMPLATE_URLS);
    const generator = useGenerator<GeneratedConfig>({
        values: form.trimmedValues,
    });

    const handleGenerate = () => {
        if (!template || !form.validate()) return;
        generator.run(() => {
            const { content, filename, warnings } = generateBcaConfig(
                template,
                form.trimmedValues,
            );
            return { output: { content, filename }, warnings };
        });
    };

    const handleReset = () => {
        form.reset();
        generator.clear();
    };

    return (
        <ConfiguratorLayout
            title="BCA FortiGate Configurator"
            subtitle="BCA Branch 50E"
            logo="/icons/bcalogo.png"
            onBack={onBack}
            onReset={handleReset}
            dirty={form.dirty}
            onGenerate={handleGenerate}
            ready={templateStatus === "ready"}
            accent="cobalt"
            toast={generator.toast}
            onDismissToast={generator.dismissToast}
            preview={
                <ConfigPreview
                    filename={generator.output?.filename ?? outputFileName("")}
                    content={generator.output?.content ?? null}
                    state={generator.state}
                    classifyLine={classifyFortiOSLine}
                />
            }
        >
            <FormSection title="Device">
                <TemplateStatus
                    status={templateStatus}
                    name={TEMPLATE_FILE}
                    error={templateError}
                    onRetry={retry}
                />
                <FieldGrid
                    fields={form.fieldsIn("device")}
                    {...form.fieldProps}
                />
            </FormSection>

            <FormSection
                title="WAN and Loopback"
                description="wan1 /30: the provider's router is the first address, the FortiGate the second. Loopback205 carries management (FortiManager, TACACS+, BGP)."
            >
                <FieldGrid fields={form.fieldsIn("wan")} {...form.fieldProps} />
            </FormSection>
        </ConfiguratorLayout>
    );
}

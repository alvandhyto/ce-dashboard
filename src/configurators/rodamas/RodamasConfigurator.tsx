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
    type RodamasOptions,
} from "./definition";
import { generateRodamasConfig } from "./generate";

interface GeneratedConfig {
    content: string;
    filename: string;
}

/** A module-level constant, so the form isn't handed a new context on every render. */
const CONTEXT: RodamasOptions = {};
const TEMPLATE_URLS = [TEMPLATE_URL];

export default function RodamasConfigurator({ onBack }: AppProps) {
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
            const { content, filename, warnings } = generateRodamasConfig(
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
            title="Rodamas FortiGate Configurator"
            subtitle="Tumbakmas Branch 40F"
            logo="/icons/rodamaslogo.png"
            onBack={onBack}
            onReset={handleReset}
            dirty={form.dirty}
            onGenerate={handleGenerate}
            ready={templateStatus === "ready"}
            accent="amber"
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
                title="WAN IDOLA"
                description="Port WAN. The provider's router is the first address of the /30, the FortiGate the second."
            >
                <FieldGrid fields={form.fieldsIn("wan")} {...form.fieldProps} />
            </FormSection>

            <FormSection
                title="LAN and Loopback"
                description="LAN /24 with the FortiGate on .1. The guest VLAN becomes 192.169.<same third octet>.1/24. The port after the colon is the admin HTTPS port (8443 if left out)."
            >
                <FieldGrid fields={form.fieldsIn("lan")} {...form.fieldProps} />
            </FormSection>

            <FormSection title="Tunnel IPs">
                <FieldGrid
                    fields={form.fieldsIn("tunnel")}
                    {...form.fieldProps}
                />
            </FormSection>
        </ConfiguratorLayout>
    );
}

import { useState } from "react";

import { ConfigPreview } from "../../components/configurator/ConfigPreview";
import { ConfiguratorLayout } from "../../components/configurator/ConfiguratorLayout";
import { FieldGrid } from "../../components/configurator/FieldGrid";
import { FormSection } from "../../components/configurator/FormSection";
import { TemplateStatus } from "../../components/configurator/TemplateStatus";
import { SelectField } from "../../components/ui/SelectField";
import type { AppProps } from "../../core/types";
import { useConfigForm } from "../../hooks/useConfigForm";
import { useGenerator } from "../../hooks/useGenerator";
import { useTemplates } from "../../hooks/useTemplates";
import { classifyRouterOSLine } from "../../lib/syntax";

import {
    FIELDS,
    DEFAULT_FIRMWARE,
    FIRMWARE_OPTIONS,
    INITIAL_OPTIONS,
    INITIAL_VALUES,
    MODEL_OPTIONS,
    fitOptions,
    outputFileName,
    portsOf,
    templateFileName,
    templateUrl,
    type Firmware,
    type MikrotikOptions,
    type Model,
} from "./definition";
import { generateMikrotikConfig } from "./generate";
import { PortPicker } from "./PortPicker";

interface GeneratedConfig {
    content: string;
    filename: string;
}

export default function MikrotikConfigurator({ onBack }: AppProps) {
    const [firmware, setFirmware] = useState<Firmware>(DEFAULT_FIRMWARE);
    const [options, setOptions] = useState<MikrotikOptions>(INITIAL_OPTIONS);
    const update = (patch: Partial<MikrotikOptions>) => setOptions((current) => fitOptions({ ...current, ...patch }));

    const form = useConfigForm({ initialValues: INITIAL_VALUES, fields: FIELDS, context: options });
    const { status: templateStatus, template, error: templateError, retry } = useTemplates([
        templateUrl(firmware),
    ]);
    const generator = useGenerator<GeneratedConfig>({ firmware, options, values: form.trimmedValues });

    const ports = portsOf(options.model);
    const portOptions = ports.map((port) => ({ value: port, label: port }));

    const handleGenerate = () => {
        if (!template || !form.validate()) return;
        generator.run(() => {
            const { content, filename, warnings } = generateMikrotikConfig(template, form.trimmedValues, options);
            return { output: { content, filename }, warnings };
        });
    };

    const handleReset = () => {
        form.reset();
        setFirmware(DEFAULT_FIRMWARE);
        setOptions(INITIAL_OPTIONS);
        generator.clear();
    };

    return (
        <ConfiguratorLayout
            title="MikroTik Configurator"
            subtitle="Internet use only"
            logo="/icons/mikrotiklogo.svg"
            onBack={onBack}
            onReset={handleReset}
            dirty={form.dirty || options !== INITIAL_OPTIONS}
            onGenerate={handleGenerate}
            ready={templateStatus === "ready"}
            accent="graphite"
            toast={generator.toast}
            onDismissToast={generator.dismissToast}
            preview={
                <ConfigPreview
                    filename={generator.output?.filename ?? outputFileName("")}
                    content={generator.output?.content ?? null}
                    state={generator.state}
                    classifyLine={classifyRouterOSLine}
                />
            }
        >
            <FormSection title="Device">
                <div className="grid grid-cols-2 gap-4">
                    <SelectField<Firmware>
                        id="select-firmware"
                        label="RouterOS"
                        value={firmware}
                        options={FIRMWARE_OPTIONS}
                        onChange={setFirmware}
                    />
                    <SelectField<Model>
                        id="select-model"
                        label="Model"
                        value={options.model}
                        options={MODEL_OPTIONS}
                        onChange={(model) => update({ model })}
                    />
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <SelectField<string>
                        id="select-wan-port"
                        label="WAN port"
                        value={options.wanPort}
                        options={portOptions}
                        onChange={(wanPort) => update({ wanPort })}
                    />
                </div>
                <TemplateStatus status={templateStatus} name={templateFileName(firmware)} error={templateError} onRetry={retry} />
                <FieldGrid fields={form.fieldsIn("device")} {...form.fieldProps} />
            </FormSection>

            <FormSection title="WAN and Loopback">
                <FieldGrid fields={form.fieldsIn("wan")} {...form.fieldProps} />
            </FormSection>

            <FormSection title="LAN">
                <FieldGrid fields={form.fieldsIn("lan")} {...form.fieldProps} />
                <PortPicker
                    ports={ports}
                    wanPort={options.wanPort}
                    selected={options.lanPorts}
                    onChange={(lanPorts) => update({ lanPorts })}
                />
            </FormSection>
        </ConfiguratorLayout>
    );
}

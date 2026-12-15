/**
 * Everything specific to the BCA project lives here: the template file, form fields,
 * validation and how the form maps to template placeholders. The UI and hooks know nothing
 * about BCA.
 *
 * The template is the running Tobelo branch (FortiGate 50E, FortiOS 6.2.17) with its site
 * values turned into placeholders. Branches only carry the management overlay
 * (SPOKE-MGMT-OV-1 to JKTTBSFTGW1, BGP over Loopback205), so the only per-site values are
 * the hostname, the wan1 /30 with its SID, and Loopback205. Secrets (ENC values,
 * certificates, FortiToken entries) are kept as in the backup. lan1's fixed speed, which
 * differs per site (1000full, 100full or auto), was left on auto.
 */
import { getSubnet } from "../../lib/cidr";
import type { Replacements } from "../../lib/placeholders";
import { hostnameRules, rules, type FieldDef } from "../../lib/validation";

/* ------------------------------------------------------------------ */
/* Template                                                             */
/* ------------------------------------------------------------------ */

export const TEMPLATE_FILE = "Template Branch 50E 6.2.17.conf";

/** Served from /public. Spaces in the file name are percent-encoded. */
export const TEMPLATE_URL = encodeURI(`/templates/bca/${TEMPLATE_FILE}`);

export const FALLBACK_FILENAME = "bca";

export const outputFileName = (hostname: string) =>
    `${hostname || FALLBACK_FILENAME}.conf`;

/* ------------------------------------------------------------------ */
/* Form                                                                 */
/* ------------------------------------------------------------------ */

export type BcaFieldKey = "hostname" | "sid_wan1" | "ip_wan1" | "loopback205";

export type BcaValues = Record<BcaFieldKey, string>;

/** No toggles: every branch has the same layout. */
export type BcaOptions = Record<string, never>;

export const INITIAL_VALUES: BcaValues = {
    hostname: "",
    sid_wan1: "",
    ip_wan1: "",
    loopback205: "",
};

/** Order here is the order on screen within each group. */
export const FIELDS: readonly FieldDef<BcaFieldKey, BcaOptions>[] = [
    {
        key: "hostname",
        group: "device",
        label: "Hostname",
        placeholder: "e.g. 2026710879-BCA-TOBELO",
        span: "full",
        required: true,
        rules: hostnameRules,
    },
    {
        key: "sid_wan1",
        group: "wan",
        label: "SID wan1",
        placeholder: "e.g. 2026710878",
        span: "full",
        required: true,
        rules: [
            rules.maxLength(20),
            rules.pattern(/^[A-Za-z0-9_-]+$/, "Use letters, numbers, hyphens and underscores only."),
        ],
    },
    {
        key: "ip_wan1",
        group: "wan",
        label: "IP wan1",
        placeholder: "e.g. 100.64.193.8/30",
        span: "full",
        required: true,
        rules: [rules.cidr({ prefix: 30, example: "100.64.193.8/30" })],
    },
    {
        key: "loopback205",
        group: "wan",
        label: "IP Loopback205",
        placeholder: "e.g. 100.104.17.180",
        span: "full",
        required: true,
        rules: [rules.ipv4()],
    },
];

/* ------------------------------------------------------------------ */
/* Template placeholders                                                */
/* ------------------------------------------------------------------ */

/** Everything the template needs from the form, worked out once. Expects trimmed, validated input. */
export function sitePlan(values: BcaValues) {
    const wan = getSubnet(values.ip_wan1);
    return {
        // The provider's router takes the first address of the /30 and the FortiGate the second.
        wanIp: wan?.at(2) ?? "",
        wanGateway: wan?.at(1) ?? "",
    };
}

export function buildReplacements(values: BcaValues): Replacements {
    const plan = sitePlan(values);
    return {
        "[HOSTNAME]": values.hostname,
        "[SID_WAN1]": values.sid_wan1,
        "[IP_WAN1]": plan.wanIp,
        "[IP_GATEWAY_WAN1]": plan.wanGateway,
        "[IP_LOOPBACK205]": values.loopback205,
    };
}

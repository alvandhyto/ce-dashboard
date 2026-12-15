/**
 * Everything specific to the Rodamas project lives here: the template file, form fields,
 * validation and how the form maps to template placeholders. The UI and hooks know nothing
 * about Rodamas.
 *
 * The template is the running Indramayu branch (40F, FortiOS 7.4.13) with its site values
 * turned into placeholders. Every branch has the same tunnels, SD-WAN, BGP, policies and
 * secrets (kept as in the backup, ENC values included); only addresses and names change.
 * DHCP reservations were taken out, as their MAC addresses belong to Indramayu's devices.
 */
import { getSubnet, isValidIPv4 } from "../../lib/cidr";
import type { Replacements } from "../../lib/placeholders";
import {
    hostnameRules,
    rules,
    type FieldDef,
    type Rule,
} from "../../lib/validation";

/* ------------------------------------------------------------------ */
/* Template                                                             */
/* ------------------------------------------------------------------ */

export const TEMPLATE_FILE = "Template Branch 40F 7.4.13.conf";

/** Served from /public. Spaces in the file name are percent-encoded. */
export const TEMPLATE_URL = encodeURI(`/templates/rodamas/${TEMPLATE_FILE}`);

export const FALLBACK_FILENAME = "rodamas";

export const outputFileName = (hostname: string) =>
    `${hostname || FALLBACK_FILENAME}.conf`;

/** Admin HTTPS port when "IP Fortinet" has none, as on every running branch. */
const DEFAULT_ADMIN_PORT = "8443";

/* ------------------------------------------------------------------ */
/* Tunnels                                                              */
/* ------------------------------------------------------------------ */

/**
 * The overlay tunnels that take a per-site address. Each is a /32 inside the hub's
 * 169.254.<third>.0/24, where the hub is .254. `localId` is the name the customer's
 * datek uses for it.
 */
const TUNNELS = [
    {
        key: "tun_inet_la",
        placeholder: "[IP_TUN_INET_LA]",
        localId: "inet-la",
        iface: "INET-LA",
        third: 105,
    },
    {
        key: "tun_inetnew",
        placeholder: "[IP_TUN_INETNEW]",
        localId: "Tunnel-inetnew",
        iface: "TUNNEL-INETNEW",
        third: 100,
    },
    {
        key: "tun_inet_bz",
        placeholder: "[IP_TUN_INET_BZ]",
        localId: "inet-bz",
        iface: "INET-BZ",
        third: 110,
    },
    {
        key: "tun_vpntunnel1",
        placeholder: "[IP_TUN_VPNTUNNEL1]",
        localId: "vpntunnel1",
        iface: "AWSTunnel-LA",
        third: 115,
    },
    {
        key: "tun_vpntunnel2",
        placeholder: "[IP_TUN_VPNTUNNEL2]",
        localId: "vpntunnel2",
        iface: "AWSTunnel-BZ",
        third: 120,
    },
] as const;

type TunnelKey = (typeof TUNNELS)[number]["key"];

/* ------------------------------------------------------------------ */
/* Form                                                                 */
/* ------------------------------------------------------------------ */

export type RodamasFieldKey =
    | "hostname"
    | "site_name"
    | "sid_wan"
    | "ip_idola"
    | "ip_fortinet"
    | "loopback205"
    | TunnelKey;

export type RodamasValues = Record<RodamasFieldKey, string>;

/** No toggles: every branch has the same layout. */
export type RodamasOptions = Record<string, never>;

export const INITIAL_VALUES: RodamasValues = {
    hostname: "",
    site_name: "",
    sid_wan: "",
    ip_idola: "",
    ip_fortinet: "",
    loopback205: "",
    tun_inet_la: "",
    tun_inetnew: "",
    tun_inet_bz: "",
    tun_vpntunnel1: "",
    tun_vpntunnel2: "",
};

/** "172.23.23.1" or "172.23.23.1:8443". */
export function parseFortinetAddress(
    value: string,
): { ip: string; port: string } | null {
    const match = /^([^:]+)(?::(\d{1,5}))?$/.exec(value);
    if (!match || !isValidIPv4(match[1])) return null;
    const port = match[2] ?? DEFAULT_ADMIN_PORT;
    const n = Number(port);
    if (!Number.isInteger(n) || n < 1 || n > 65535) return null;
    return { ip: match[1], port: String(n) };
}

/**
 * The LAN is a /24 in the template (and its guest VLAN 192.169.<same third octet>.0/24), with
 * the FortiGate on .1 and DHCP handing out .2 to .254. So the address must end in .1.
 */
const fortinetRule: Rule = (value) => {
    const parsed = parseFortinetAddress(value);
    if (!parsed)
        return "Enter the FortiGate LAN IP, optionally with the admin port, for example 172.23.23.1:8443.";
    if (!parsed.ip.endsWith(".1")) {
        return "On every branch the FortiGate is .1 of its /24 LAN, for example 172.23.23.1.";
    }
    return null;
};

/** The provider's router takes the first address of the /30 and the FortiGate the second. */
const idolaRules: Rule[] = [
    rules.cidr({ prefix: 30, example: "103.8.187.192/30" }),
];

const tunnelRule =
    (third: number): Rule =>
    (value) => {
        if (!isValidIPv4(value))
            return `Enter a valid IPv4 address, for example 169.254.${third}.99.`;
        const [a, b, c, d] = value.split(".").map(Number);
        if (a !== 169 || b !== 254 || c !== third)
            return `This tunnel lives in 169.254.${third}.0/24.`;
        if (d === 0 || d === 254 || d === 255)
            return `.${d} can't be the branch address (.254 is the hub).`;
        return null;
    };

/** Order here is the order on screen within each group. */
export const FIELDS: readonly FieldDef<RodamasFieldKey, RodamasOptions>[] = [
    {
        key: "hostname",
        group: "device",
        label: "Hostname",
        placeholder: "e.g. 2026727343-TUMBAKMAS-PONTIANAK",
        span: "full",
        required: true,
        rules: hostnameRules,
    },
    {
        key: "site_name",
        group: "device",
        label: "Site Name",
        placeholder: "e.g. PONTIANAK",
        span: "full",
        required: true,
        rules: [
            rules.maxLength(31),
            rules.pattern(
                /^[A-Za-z0-9 _-]+$/,
                "Use letters, numbers, spaces, hyphens and underscores only.",
            ),
        ],
    },
    {
        key: "sid_wan",
        group: "wan",
        label: "SID Internet",
        placeholder: "e.g. 2026727341 - Internet 10 Mbps",
        span: "full",
        required: true,
        rules: [
            rules.maxLength(255),
            rules.pattern(/^[^"\\]+$/, "No quotes or backslashes."),
        ],
    },
    {
        key: "ip_idola",
        group: "wan",
        label: "IP Network IDOLA",
        placeholder: "e.g. 103.8.187.192/30",
        span: "full",
        required: true,
        rules: idolaRules,
    },
    {
        key: "ip_fortinet",
        group: "lan",
        label: "IP Fortinet (LAN)",
        placeholder: "e.g. 172.23.23.1:8443",
        required: true,
        rules: [fortinetRule],
    },
    {
        key: "loopback205",
        group: "lan",
        label: "IP Loopback205",
        placeholder: "e.g. 100.104.4.177",
        required: true,
        rules: [rules.ipv4()],
    },
    ...TUNNELS.map(
        (tunnel): FieldDef<RodamasFieldKey, RodamasOptions> => ({
            key: tunnel.key,
            group: "tunnel",
            label: tunnel.iface,
            placeholder: `e.g. 169.254.${tunnel.third}.99`,
            required: true,
            rules: [tunnelRule(tunnel.third)],
        }),
    ),
];

/* ------------------------------------------------------------------ */
/* Template placeholders                                                */
/* ------------------------------------------------------------------ */

/** Everything the template needs from the form, worked out once. Expects trimmed, validated input. */
export function sitePlan(values: RodamasValues) {
    const idola = getSubnet(values.ip_idola);
    const fortinet = parseFortinetAddress(values.ip_fortinet);
    const lanPrefix = fortinet
        ? fortinet.ip.split(".").slice(0, 3).join(".")
        : "";
    const third = lanPrefix.split(".")[2] ?? "";
    const site = values.site_name.toUpperCase();
    return {
        wanIp: idola?.at(2) ?? "",
        wanGateway: idola?.at(1) ?? "",
        lanPrefix,
        guestPrefix: third ? `192.169.${third}` : "",
        adminPort: fortinet?.port ?? DEFAULT_ADMIN_PORT,
        site,
        siteSlug: site.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
    };
}

export function buildReplacements(values: RodamasValues): Replacements {
    const plan = sitePlan(values);
    const replacements: Replacements = {
        "[HOSTNAME]": values.hostname,
        "[SITE_NAME]": plan.site,
        "[SITE_SLUG]": plan.siteSlug,
        "[ADMIN_PORT]": plan.adminPort,
        "[SID_WAN]": values.sid_wan,
        "[IP_WAN]": plan.wanIp,
        "[IP_GATEWAY_WAN]": plan.wanGateway,
        "[LAN_PREFIX]": plan.lanPrefix,
        "[GUEST_PREFIX]": plan.guestPrefix,
        "[IP_LOOPBACK205]": values.loopback205,
    };
    for (const tunnel of TUNNELS)
        replacements[tunnel.placeholder] = values[tunnel.key];
    return replacements;
}

/**
 * Everything specific to the MikroTik generator lives here: the template file, the models
 * and their ports, form fields, validation and how the form maps to template placeholders.
 *
 * Not tied to one customer. The RouterOS 6 template is a running internet-only branch (6.49.5,
 * RB1100) with its site values turned into placeholders, and the v7 ones are the same config
 * in v7 syntax: a single internet link with
 * masquerade, management over Loopback205 (SSTP spoke to the hub, BGP205 to JKTTBSMKGW1,
 * RADIUS login) and a LAN bridge with DHCP over some of the ports. Secrets (SSTP password,
 * RADIUS secret) are kept as in the backup.
 */
import { getSubnet, sameSubnet, type Subnet } from "../../lib/cidr";
import type { Replacements } from "../../lib/placeholders";
import { rules, type FieldDef } from "../../lib/validation";

/* ------------------------------------------------------------------ */
/* Template                                                             */
/* ------------------------------------------------------------------ */

/**
 * One template per RouterOS generation. They differ only in BGP and NTP: v7 dropped
 * /routing bgp peer and network for connection plus an address list, and from 7.20 the AS
 * and router-id sit on a BGP instance that the connection names.
 */
export const FIRMWARES = {
    v6: { label: "RouterOS 6", file: "Template Internet 6.49.5.rsc" },
    v7: { label: "RouterOS 7.1 - 7.19", file: "Template Internet 7.rsc" },
    v720: { label: "RouterOS 7.20+", file: "Template Internet 7.20.rsc" },
} as const;

export type Firmware = keyof typeof FIRMWARES;

export const DEFAULT_FIRMWARE: Firmware = "v6";

export const FIRMWARE_OPTIONS = (Object.keys(FIRMWARES) as Firmware[]).map((value) => ({
    value,
    label: FIRMWARES[value].label,
}));

export const templateFileName = (firmware: Firmware) => FIRMWARES[firmware].file;

/** Served from /public. Spaces in the file name are percent-encoded. */
export const templateUrl = (firmware: Firmware) => encodeURI(`/templates/mikrotik/${templateFileName(firmware)}`);

export const FALLBACK_FILENAME = "mikrotik";

export const outputFileName = (hostname: string) => `${hostname || FALLBACK_FILENAME}.rsc`;

/* ------------------------------------------------------------------ */
/* Models and ports                                                     */
/* ------------------------------------------------------------------ */

const ether = (count: number) => Array.from({ length: count }, (_, i) => `ether${i + 1}`);

export const MODELS = {
    rb1100: { label: "RB1100AHx2 / AHx4", ports: ether(13) },
    rb4011: { label: "RB4011", ports: [...ether(10), "sfp-sfpplus1"] },
    rb3011: { label: "RB3011 / RB2011", ports: [...ether(10), "sfp1"] },
    hex: { label: "hEX / RB450Gx4", ports: ether(5) },
} as const satisfies Record<string, { label: string; ports: readonly string[] }>;

export type Model = keyof typeof MODELS;

export const DEFAULT_MODEL: Model = "rb1100";

export const MODEL_OPTIONS = (Object.keys(MODELS) as Model[]).map((value) => ({
    value,
    label: MODELS[value].label,
}));

export const portsOf = (model: Model): readonly string[] => MODELS[model].ports;

/** Choices made outside the text fields. */
export interface MikrotikOptions {
    model: Model;
    wanPort: string;
    /** Ports in the LAN bridge, in the model's port order. */
    lanPorts: readonly string[];
}

export const INITIAL_OPTIONS: MikrotikOptions = {
    model: DEFAULT_MODEL,
    wanPort: "ether1",
    lanPorts: ["ether2"],
};

/**
 * Keeps the choices valid for a model: the WAN port falls back to the first port, LAN ports
 * the model doesn't have are dropped, and the WAN port is never also a LAN port.
 */
export function fitOptions(options: MikrotikOptions): MikrotikOptions {
    const ports = portsOf(options.model);
    const wanPort = ports.includes(options.wanPort) ? options.wanPort : ports[0];
    const lanPorts = options.lanPorts.filter((port) => port !== wanPort && ports.includes(port));
    return { ...options, wanPort, lanPorts };
}

/* ------------------------------------------------------------------ */
/* Form                                                                 */
/* ------------------------------------------------------------------ */

export type MikrotikFieldKey = "hostname" | "ip_wan" | "gateway_wan" | "loopback205" | "ip_lan";

export type MikrotikValues = Record<MikrotikFieldKey, string>;

export const INITIAL_VALUES: MikrotikValues = {
    hostname: "",
    ip_wan: "",
    gateway_wan: "",
    loopback205: "",
    ip_lan: "",
};

/** System identity: no spaces or quotes, so it never needs quoting. */
const identityRules = [
    rules.maxLength(64),
    rules.pattern(/^[A-Za-z0-9_.-]+$/, "Use letters, numbers, dots, hyphens and underscores only."),
];

/** Order here is the order on screen within each group. */
export const FIELDS: readonly FieldDef<MikrotikFieldKey, MikrotikOptions>[] = [
    {
        key: "hostname",
        group: "device",
        label: "Hostname",
        placeholder: "e.g. 2026726847-JAJANAN_ANAK_BANGSA",
        span: "full",
        required: true,
        rules: identityRules,
    },
    {
        key: "ip_wan",
        group: "wan",
        label: "IP WAN",
        placeholder: "e.g. 123.231.162.118/30",
        required: true,
        rules: [rules.cidr({ example: "123.231.162.118/30" }), rules.pattern(/\/(\d|[12]\d|30)$/, "Use a prefix of /30 or shorter.")],
    },
    {
        key: "gateway_wan",
        group: "wan",
        label: "Gateway WAN",
        placeholder: "Auto",
        rules: [rules.ipv4()],
    },
    {
        key: "loopback205",
        group: "wan",
        label: "IP Loopback205",
        placeholder: "e.g. 100.104.17.205",
        span: "full",
        required: true,
        rules: [rules.ipv4()],
    },
    {
        key: "ip_lan",
        group: "lan",
        label: "IP LAN",
        placeholder: "e.g. 192.168.10.1/24",
        span: "full",
        required: true,
        rules: [
            rules.cidr({ requireHost: true, example: "192.168.10.1/24" }),
            rules.pattern(/\/(\d|[12]\d|30)$/, "Use a prefix of /30 or shorter."),
        ],
    },
];

/* ------------------------------------------------------------------ */
/* Template placeholders                                                */
/* ------------------------------------------------------------------ */

/**
 * Where the router and its gateway sit on the WAN subnet.
 *
 * A /30 entered by its network address (as the datek gives it) follows the usual layout: the
 * provider's router on the first address, ours on the second. Otherwise the entered address
 * is ours, and the gateway, unless given, is the first usable address (or the last one, when
 * ours is the first).
 */
export function wanPlan(ipWan: string, gatewayWan: string) {
    const subnet = getSubnet(ipWan);
    if (!subnet) return null;

    const byNetwork = subnet.index === 0 && subnet.prefix === 30;
    const address = byNetwork ? (subnet.at(2) ?? "") : subnet.ip;
    const autoGateway = byNetwork
        ? (subnet.at(1) ?? "")
        : address === subnet.firstUsable
          ? subnet.lastUsable
          : subnet.firstUsable;

    return { subnet, address, gateway: gatewayWan || autoGateway };
}

/**
 * The DHCP pool: every usable LAN address except the router's own. One range when the router
 * sits at either end of the subnet, two around it otherwise.
 */
export function dhcpRange(lan: Subnet): string {
    const first = lan.index === 1 ? lan.at(2) : lan.firstUsable;
    const last = lan.index === lan.size - 2 ? lan.at(lan.size - 3) : lan.lastUsable;
    if (lan.index === 1 || lan.index === lan.size - 2) return `${first}-${last}`;
    return `${lan.firstUsable}-${lan.at(lan.index - 1)},${lan.at(lan.index + 1)}-${lan.lastUsable}`;
}

/** Things worth a second look before loading the script. The script is still produced. */
export function checkPlan(values: MikrotikValues, options: MikrotikOptions): string[] {
    const warnings: string[] = [];
    const wan = wanPlan(values.ip_wan, values.gateway_wan);
    const lan = getSubnet(values.ip_lan);

    if (wan && values.gateway_wan) {
        if (!sameSubnet(values.gateway_wan, wan.subnet.network, wan.subnet.netmask)) {
            warnings.push(`Gateway WAN ${values.gateway_wan} is outside ${wan.subnet.network}/${wan.subnet.prefix}.`);
        } else if (values.gateway_wan === wan.address) {
            warnings.push(`Gateway WAN is the router's own address (${wan.address}).`);
        }
    }
    if (wan && lan) {
        const mask = wan.subnet.prefix < lan.prefix ? wan.subnet.netmask : lan.netmask;
        if (sameSubnet(wan.subnet.network, lan.network, mask)) {
            warnings.push(`The LAN ${lan.network}/${lan.prefix} overlaps the WAN ${wan.subnet.network}/${wan.subnet.prefix}.`);
        }
    }
    if (options.lanPorts.length === 0) {
        warnings.push("No LAN port is selected, so the LAN bridge has no ports.");
    }
    return warnings;
}

export function buildReplacements(values: MikrotikValues, options: MikrotikOptions): Replacements {
    const wan = wanPlan(values.ip_wan, values.gateway_wan);
    const lan = getSubnet(values.ip_lan);

    const bridgePorts = options.lanPorts.map((port) => `add bridge=LAN interface=${port}`);

    return {
        "[HOSTNAME]": values.hostname,
        "[WAN_PORT]": options.wanPort,
        "[IP_WAN]": wan ? `${wan.address}/${wan.subnet.prefix}` : "",
        "[NETWORK_WAN]": wan?.subnet.network ?? "",
        "[IP_GATEWAY_WAN]": wan?.gateway ?? "",
        "[IP_LOOPBACK205]": values.loopback205,
        "[IP_LAN]": values.ip_lan,
        "[NETWORK_LAN]": lan?.network ?? "",
        "[SUBNET_LAN]": lan ? `${lan.network}/${lan.prefix}` : "",
        "[IP_GATEWAY_LAN]": lan?.ip ?? "",
        "[DHCP_RANGE]": lan ? dhcpRange(lan) : "",
        "[BRIDGE_PORTS]": bridgePorts.join("\n"),
    };
}

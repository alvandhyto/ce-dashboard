/**
 * Checks the MikroTik generator against its template. Run it after changing either:
 *
 *     npx tsx scripts/verify-mikrotik.ts
 *
 * Regenerates Jajanan Anak Bangsa (the branch the RouterOS 6 template was built from) and
 * checks that every line of its export comes back, apart from the leftovers the template
 * drops on purpose and the LAN port comments, which the form doesn't take. Checks that the v7 templates differ from v6 only in BGP and NTP, then
 * the address plan on a few edge cases.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
    FIELDS,
    INITIAL_OPTIONS,
    INITIAL_VALUES,
    dhcpRange,
    fitOptions,
    wanPlan,
    FIRMWARES,
    templateFileName,
    type Firmware,
    type MikrotikOptions,
    type MikrotikValues,
} from "../src/configurators/mikrotik/definition";
import { generateMikrotikConfig } from "../src/configurators/mikrotik/generate";
import { getSubnet } from "../src/lib/cidr";
import { validateFields } from "../src/lib/validation";

const load = (firmware: Firmware) => readFileSync(`public/templates/mikrotik/${templateFileName(firmware)}`, "utf8");
const template = load("v6");

let n = 0;
const t = (name: string, fn: () => void) => {
    fn();
    n++;
    console.log("ok -", name);
};

/** The export as RouterOS wrote it, with its "\" line continuations joined. */
const JAB_EXPORT = `/interface bridge
add name=LAN
add name=Loopback205
/interface ethernet
set [ find default-name=ether1 ] comment="TO INTERNET"
/interface sstp-client
add connect-to=202.152.32.204 disabled=no name=spoke-sstp-1 password=CUvSKvHQ8lWYvYr user=ov-spoke-1
/ip pool
add name=dhcp_pool0 ranges=192.168.10.2-192.168.10.254
/ip dhcp-server
add address-pool=dhcp_pool0 disabled=no interface=LAN name=dhcp1
/routing bgp instance
add as=4200000002 name=BGP205 router-id=100.104.17.205
/interface bridge port
add bridge=LAN interface=ether2
add bridge=LAN interface=ether3
add bridge=LAN interface=ether4
/ip address
add address=123.231.162.118/30 comment="INET LINTASARTA" interface=ether1 network=123.231.162.116
add address=192.168.10.1/24 comment=LAN interface=LAN network=192.168.10.0
add address=100.104.17.205 interface=Loopback205 network=100.104.17.205
/ip dhcp-server network
add address=192.168.10.0/24 dns-server=202.152.0.2,202.152.5.36 gateway=192.168.10.1
/ip firewall nat
add action=masquerade chain=srcnat out-interface=ether1
/ip route
add distance=1 gateway=123.231.162.117
/radius
add address=172.29.191.12 secret=laadmin service=login src-address=100.104.17.205
add address=172.29.191.13 secret=laadmin service=login src-address=100.104.17.205
/routing bgp network
add network=100.104.17.205/32
/routing bgp peer
add instance=BGP205 name=JKTTBSMKGW1 remote-address=100.112.127.254 remote-as=4200000000
/system identity
set name=2026726847-JAJANAN_ANAK_BANGSA
/system ntp client
set enabled=yes primary-ntp=123.231.138.90`;

const JAB_VALUES: MikrotikValues = {
    ...INITIAL_VALUES,
    hostname: "2026726847-JAJANAN_ANAK_BANGSA",
    ip_wan: "123.231.162.118/30",
    loopback205: "100.104.17.205",
    ip_lan: "192.168.10.1/24",
};
const JAB_OPTIONS: MikrotikOptions = {
    model: "rb1100",
    wanPort: "ether1",
    lanPorts: ["ether2", "ether3", "ether4"],
};

t("Jajanan Anak Bangsa validates", () => {
    assert.deepEqual(validateFields(FIELDS, JAB_VALUES, JAB_OPTIONS), {});
});

t("Jajanan Anak Bangsa regenerates line for line", () => {
    const { content, filename, warnings } = generateMikrotikConfig(template, JAB_VALUES, JAB_OPTIONS);
    assert.equal(filename, "2026726847-JAJANAN_ANAK_BANGSA.rsc");
    assert.deepEqual(warnings, []);
    const lines = new Set(content.split("\n"));
    for (const line of JAB_EXPORT.split("\n")) assert.ok(lines.has(line), `missing: ${line}`);
});

t("a /30 entered by its network address: gateway first, router second", () => {
    const plan = wanPlan("100.64.193.8/30", "");
    assert.equal(plan?.address, "100.64.193.10");
    assert.equal(plan?.gateway, "100.64.193.9");
});

t("router on the first address: gateway on the last", () => {
    const plan = wanPlan("10.1.1.1/29", "");
    assert.equal(plan?.address, "10.1.1.1");
    assert.equal(plan?.gateway, "10.1.1.6");
});

t("a typed gateway wins", () => {
    assert.equal(wanPlan("10.1.1.3/29", "10.1.1.6")?.gateway, "10.1.1.6");
});

t("DHCP pool skips the router wherever it sits", () => {
    const range = (cidr: string) => dhcpRange(getSubnet(cidr)!);
    assert.equal(range("192.168.10.1/24"), "192.168.10.2-192.168.10.254");
    assert.equal(range("192.168.10.254/24"), "192.168.10.1-192.168.10.253");
    assert.equal(range("192.168.10.100/24"), "192.168.10.1-192.168.10.99,192.168.10.101-192.168.10.254");
    assert.equal(range("10.0.0.1/30"), "10.0.0.2-10.0.0.2");
});

t("changing model keeps the ports valid", () => {
    const fitted = fitOptions({
        model: "hex",
        wanPort: "ether13",
        lanPorts: ["ether1", "ether3", "ether9"],
    });
    assert.equal(fitted.wanPort, "ether1");
    assert.deepEqual(fitted.lanPorts, ["ether3"]);
});

t("default form leaves no placeholders", () => {
    const { content } = generateMikrotikConfig(template, JAB_VALUES, INITIAL_OPTIONS);
    assert.doesNotMatch(content, /\[[A-Z_0-9]+\]/);
});

t("overlapping LAN and a gateway outside the WAN are flagged", () => {
    const { warnings } = generateMikrotikConfig(
        template,
        { ...JAB_VALUES, gateway_wan: "1.1.1.1", ip_lan: "123.231.162.1/24" },
        JAB_OPTIONS,
    );
    assert.equal(warnings.length, 2);
});

/** Lines of a script, without the comment header. */
const body = (text: string) => text.split("\n").filter((line) => !line.startsWith("#"));

t("v7 templates are v6 apart from BGP and NTP", () => {
    const v6 = new Set(body(template));
    const allowed = /^(\/routing bgp (instance|connection)|\/ip firewall address-list|\/system ntp client servers|add (as=|instance=|address=\[IP_LOOPBACK205\]\/32 list=|address=123\.231\.138\.90)|set enabled=yes$)/;
    for (const firmware of ["v7", "v720"] as const) {
        const lines = body(load(firmware));
        for (const line of lines) assert.ok(v6.has(line) || allowed.test(line), `${firmware} adds: ${line}`);
        const v7 = new Set(lines);
        const removed = [...v6].filter((line) => !v7.has(line));
        for (const line of removed) {
            assert.match(line, /^(\/routing bgp (network|peer|instance)|add (network=|instance=BGP205 name=|as=)|set enabled=yes primary-ntp=)/, `${firmware} drops: ${line}`);
        }
    }
});

t("every template generates with nothing left to fill", () => {
    for (const firmware of Object.keys(FIRMWARES) as Firmware[]) {
        const { content, warnings } = generateMikrotikConfig(load(firmware), JAB_VALUES, JAB_OPTIONS);
        assert.deepEqual(warnings, [], firmware);
        assert.ok(content.includes("100.104.17.205"), firmware);
    }
});

t("7.20+ puts the AS and router-id on the instance, 7.1-7.19 on the connection", () => {
    const v720 = generateMikrotikConfig(load("v720"), JAB_VALUES, JAB_OPTIONS).content;
    assert.ok(v720.includes("add as=4200000002 name=BGP205 router-id=100.104.17.205"));
    assert.ok(v720.includes("add instance=BGP205 local.role=ebgp name=JKTTBSMKGW1"));
    const v7 = generateMikrotikConfig(load("v7"), JAB_VALUES, JAB_OPTIONS).content;
    assert.doesNotMatch(v7, /routing bgp instance/);
    assert.ok(v7.includes("add as=4200000002 local.role=ebgp name=JKTTBSMKGW1 output.network=BGP205-NETWORKS remote.address=100.112.127.254 remote.as=4200000000 router-id=100.104.17.205"));
    for (const content of [v7, v720]) {
        assert.ok(content.includes("add address=100.104.17.205/32 list=BGP205-NETWORKS"));
        assert.doesNotMatch(content, /primary-ntp|routing bgp (peer|network)/);
    }
});

console.log(`\n${n} checks passed`);

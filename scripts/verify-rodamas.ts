/**
 * Checks the Rodamas generator against its template. Run it after changing either:
 *
 *     npx tsx scripts/verify-rodamas.ts
 *
 * Generates the Pontianak example and checks that every placeholder is filled, the derived
 * addresses land where the running branches have them, no Indramayu value is left over,
 * and nothing else moved.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { INITIAL_VALUES, TEMPLATE_FILE, type RodamasValues } from "../src/configurators/rodamas/definition";
import { generateRodamasConfig } from "../src/configurators/rodamas/generate";
import { validateFields } from "../src/lib/validation";
import { FIELDS } from "../src/configurators/rodamas/definition";

const template = readFileSync(`public/templates/rodamas/${TEMPLATE_FILE}`, "utf8");

let n = 0;
const t = (name: string, fn: () => void) => {
    fn();
    n++;
    console.log("ok -", name);
};

const VALUES: RodamasValues = {
    ...INITIAL_VALUES,
    hostname: "2026727343-TUMBAKMAS-PONTIANAK",
    site_name: "Pontianak",
    sid_wan: "2026727341 - Internet 10 Mbps",
    ip_idola: "103.8.187.192/30",
    ip_fortinet: "172.23.23.1:8443",
    loopback205: "100.104.4.250",
    tun_inet_la: "169.254.105.99",
    tun_inetnew: "169.254.100.99",
    tun_inet_bz: "169.254.110.99",
    tun_vpntunnel1: "169.254.115.99",
    tun_vpntunnel2: "169.254.120.99",
};

/** The `edit` block named `name` inside top-level section `section`. */
function block(config: string, section: string, name: string): string {
    const start = config.indexOf(`\n${section}\n`);
    assert.ok(start >= 0, `missing ${section}`);
    const end = config.indexOf("\nend\n", start);
    const body = config.slice(start, end);
    const from = body.indexOf(`    edit "${name}"\n`);
    assert.ok(from >= 0, `missing ${name} in ${section}`);
    return body.slice(from, body.indexOf("\n    next", from));
}

t("the example passes validation", () => {
    assert.deepEqual(validateFields(FIELDS, VALUES, {}), {});
});

t("validation rejects tunnels outside their /24 and a LAN not on .1", () => {
    const errors = validateFields(FIELDS, { ...VALUES, tun_inet_la: "169.254.100.99", ip_fortinet: "172.23.23.5" }, {});
    assert.ok(errors.tun_inet_la);
    assert.ok(errors.ip_fortinet);
    assert.ok(validateFields(FIELDS, { ...VALUES, tun_inet_bz: "169.254.110.254" }, {}).tun_inet_bz);
});

{
    const label = "Pontianak";
    const values = VALUES;
    const { content, warnings } = generateRodamasConfig(template, values);

    t(`${label}: no placeholders left`, () => {
        assert.ok(!/\[[A-Z][A-Z0-9_]*\]/.test(content), content.match(/\[[A-Z][A-Z0-9_]*\]/)?.[0]);
        assert.ok(!warnings.some((w) => w.includes("unfilled")));
    });

    t(`${label}: no Indramayu values`, () => {
        for (const old of ["103.229.164.", "172.23.14.", "192.169.14.", "100.104.4.177", "tns_indramayu", '"INDRAMAYU"']) {
            assert.ok(!content.includes(old), old);
        }
    });

    t(`${label}: site values in place`, () => {
        assert.ok(content.includes('    set hostname "2026727343-TUMBAKMAS-PONTIANAK"\n'));
        assert.ok(content.includes("    set admin-sport 8443\n"));
        assert.ok(content.includes('    set location "PONTIANAK"\n'));
        assert.ok(content.includes('        set name "tns_pontianak"\n'));

        const wan = block(content, "config system interface", "wan");
        assert.match(wan, /set ip 103\.8\.187\.194 255\.255\.255\.252\n/);
        assert.match(wan, /set description "2026727341 - Internet 10 Mbps"\n/);
        assert.match(block(content, "config system interface", "lan"), /set ip 172\.23\.23\.1 255\.255\.255\.0\n/);
        assert.match(block(content, "config system interface", "Vlan Guest"), /set ip 192\.169\.23\.1 255\.255\.255\.0\n/);
        assert.match(block(content, "config system interface", "Loopback205"), /set ip 100\.104\.4\.250 255\.255\.255\.255\n/);

        const tunnels: Record<string, string> = {
            "INET-LA": "169.254.105.99",
            "TUNNEL-INETNEW": "169.254.100.99",
            "INET-BZ": "169.254.110.99",
            "AWSTunnel-LA": "169.254.115.99",
            "AWSTunnel-BZ": "169.254.120.99",
        };
        for (const [name, ip] of Object.entries(tunnels)) {
            assert.ok(block(content, "config system interface", name).includes(`set ip ${ip} 255.255.255.255\n`), name);
        }

        assert.equal(content.split("set gateway 103.8.187.193\n").length - 1, 3);
        assert.ok(content.includes("    set router-id 172.23.23.1\n"));
        assert.ok(content.includes("set prefix 172.23.23.0 255.255.255.0\n"));
        assert.ok(content.includes("set fmg-source-ip 100.104.4.250\n"));
    });

    t(`${label}: secrets kept`, () => {
        assert.equal(content.split("set psksecret ENC ").length - 1, 9);
    });

    t(`${label}: every other line matches the template`, () => {
        const tpl = template.split("\n");
        const out = content.split("\n");
        assert.equal(out.length, tpl.length);
        tpl.forEach((line, i) => {
            if (!/\[[A-Z][A-Z0-9_]*\]/.test(line)) assert.equal(out[i], line, `line ${i + 1}`);
        });
    });
}

console.log(`\n${n} checks passed`);

/**
 * Checks the BCA generator against its template. Run it after changing either:
 *
 *     npx tsx scripts/verify-bca.ts
 *
 * Generates the three running branches (Tobelo, Wayame, Golden City) from their own values
 * and checks that every placeholder is filled, the derived addresses land where the backups
 * have them, and nothing else moved.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FIELDS, INITIAL_VALUES, TEMPLATE_FILE, type BcaValues } from "../src/configurators/bca/definition";
import { generateBcaConfig } from "../src/configurators/bca/generate";
import { validateFields } from "../src/lib/validation";

const template = readFileSync(`public/templates/bca/${TEMPLATE_FILE}`, "utf8");

let n = 0;
const t = (name: string, fn: () => void) => {
    fn();
    n++;
    console.log("ok -", name);
};

/** The three branches the template was built from, as their backups have them. */
const SITES: { label: string; values: BcaValues; wan: string; gateway: string }[] = [
    {
        label: "Tobelo",
        values: {
            ...INITIAL_VALUES,
            hostname: "2026710879-BCA-TOBELO",
            sid_wan1: "2026710878",
            ip_wan1: "100.64.193.8/30",
            loopback205: "100.104.17.180",
        },
        wan: "100.64.193.10",
        gateway: "100.64.193.9",
    },
    {
        label: "Wayame",
        values: {
            ...INITIAL_VALUES,
            hostname: "2026721752-BCA-WAYAME",
            sid_wan1: "2026721751",
            ip_wan1: "100.64.73.252/30",
            loopback205: "100.104.16.247",
        },
        wan: "100.64.73.254",
        gateway: "100.64.73.253",
    },
    {
        label: "Golden City",
        values: {
            ...INITIAL_VALUES,
            hostname: "2026729961-BCA-GOLDEN_CITY",
            sid_wan1: "2026729960",
            ip_wan1: "100.64.4.240/30",
            loopback205: "100.104.17.213",
        },
        wan: "100.64.4.242",
        gateway: "100.64.4.241",
    },
];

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

t("validation rejects a WAN that is not a /30 and a bad loopback", () => {
    const errors = validateFields(
        FIELDS,
        { ...SITES[0].values, ip_wan1: "100.64.193.8/29", loopback205: "100.104.17" },
        {},
    );
    assert.ok(errors.ip_wan1);
    assert.ok(errors.loopback205);
});

for (const { label, values, wan, gateway } of SITES) {
    const { content, warnings } = generateBcaConfig(template, values);
    const lo = values.loopback205;

    t(`${label}: passes validation`, () => {
        assert.deepEqual(validateFields(FIELDS, values, {}), {});
    });

    t(`${label}: no placeholders left`, () => {
        assert.ok(!/\[[A-Z][A-Z0-9_]*\]/.test(content), content.match(/\[[A-Z][A-Z0-9_]*\]/)?.[0]);
        assert.deepEqual(warnings, []);
    });

    t(`${label}: site values in place`, () => {
        assert.ok(content.includes(`    set hostname "${values.hostname}"\n`));
        const wan1 = block(content, "config system interface", "wan1");
        assert.ok(wan1.includes(`set ip ${wan} 255.255.255.252\n`));
        assert.ok(wan1.includes(`set alias "${values.sid_wan1}-TO-FO_LA"\n`));
        assert.ok(block(content, "config system interface", "Loopback205").includes(`set ip ${lo} 255.255.255.255\n`));
        assert.ok(content.includes(`        set gateway ${gateway}\n        set device "wan1"\n`));
        assert.ok(content.includes(`    set fmg-source-ip ${lo}\n`));
        assert.equal(content.split(`set source-ip "${lo}"\n`).length - 1, 2);
        assert.ok(content.includes(`    set router-id ${lo}\n`));
        assert.equal(content.split(`set prefix ${lo} 255.255.255.255\n`).length - 1, 2);
    });

    t(`${label}: no Tobelo-only values left`, () => {
        if (label === "Tobelo") return;
        for (const old of ["100.64.193.", "100.104.17.180", "2026710878", "TOBELO"]) assert.ok(!content.includes(old), old);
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

t("secrets kept", () => {
    assert.ok(template.includes("set psksecret ENC "));
    assert.ok(template.includes('edit "Fortinet_CA_SSL"'));
    assert.ok(template.includes('edit "FTKMOB184C5F5BC8"'));
});

console.log(`\n${n} checks passed`);

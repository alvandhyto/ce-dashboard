/**
 * Model and version read from a firmware file name, as each vendor names its images.
 * Anything unrecognised falls back to the first version-looking number, or nothing.
 */
export interface FirmwareInfo {
    model?: string;
    version?: string;
    build?: string;
    /** Extra labels, e.g. Versa's Bionic / WSM. */
    tags?: string[];
}

/** FGT_40F-v7.4.8.M-build2795-FORTINET.out, FWF_40F-v7.2.11..., FGT_60F_3G4G-v7.4.4... */
const FORTINET = /^(FGT|FWF|FGR|FFW|FAP|FSW)_([A-Z0-9_]+?)-v(\d+(?:\.\d+)+)(?:\.[A-Z])?(?:-build(\d+))?/i;
const FORTINET_FAMILY: Record<string, string> = {
    FGT: "FortiGate ",
    FWF: "FortiWiFi ",
    FGR: "Rugged ",
    FFW: "FortiFirewall ",
    FAP: "FortiAP ",
    FSW: "FortiSwitch ",
};

/** versa-flexvnf-20240612-061234-a2c36a5-22.1.4-B.bin; -B = Bionic (Ubuntu 18.04), none = Trusty (14.04), "wsm" anywhere = WSM build. */
const VERSA = /versa-([a-z]+)-.*?(\d{2}\.\d+\.\d+)(?:-(B))?(?=[-_.]|$)/i;
const WSM = /(^|[-_.])wsm([-_.]|$)/i;
const VERSA_PRODUCT: Record<string, string> = {
    flexvnf: "FlexVNF",
    director: "Director",
    analytics: "Analytics",
    concerto: "Concerto",
};

/** routeros-7.20-arm.npk, routeros-arm-6.49.5.npk, routeros-7.20.npk */
const ROUTEROS = /routeros-(?:([a-z0-9]+)-)?(\d+\.\d+(?:\.\d+)?(?:rc\d+|beta\d+)?)(?:-([a-z0-9]+))?\.npk/i;

const GENERIC = /v?(\d+\.\d+(?:\.\d+){0,2})/i;

export function parseFirmware(name: string): FirmwareInfo {
    const fortinet = FORTINET.exec(name);
    if (fortinet) {
        const [, family, model, version, build] = fortinet;
        return {
            model: FORTINET_FAMILY[family.toUpperCase()] + model.toUpperCase().replace(/_/g, " "),
            version: `v${version}`,
            build,
        };
    }

    const versa = VERSA.exec(name);
    if (versa) {
        const product = versa[1].toLowerCase();
        return {
            model: `Versa ${VERSA_PRODUCT[product] ?? versa[1]}`,
            version: versa[2],
            tags: [versa[3] ? "Bionic" : "Trusty", WSM.test(name) ? "WSM" : "Non-WSM"],
        };
    }

    const routeros = ROUTEROS.exec(name);
    if (routeros) {
        const arch = routeros[1] ?? routeros[3];
        return { model: arch ? `MikroTik RouterOS ${arch}` : "MikroTik RouterOS", version: routeros[2] };
    }

    const generic = GENERIC.exec(name);
    return generic ? { version: generic[1] } : {};
}

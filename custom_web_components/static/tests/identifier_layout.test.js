import { describe, expect, test } from "@odoo/hoot";
import { identifierLayoutConfig } from "@custom_web_components/identifier/identifier_layout";
import { frozenFirst, orderedColumns } from "@custom_web_components/utils/list_layout";

describe.current.tags("cwc");

const columns = [
    { type: "field", name: "internal_code", widget: "cwc_identifier", optional: "show" },
    { type: "field", name: "name" },
    { type: "field", name: "price" },
];

test("old personal layouts cannot hide or displace an object's identity", () => {
    const saved = {
        internal_code: { visible: false, sequence: 9, width: 180 },
        name: { sequence: 0 },
        price: { sequence: 1, visible: false },
    };
    const snapshot = JSON.stringify(saved);
    const config = identifierLayoutConfig(columns, saved);
    expect(orderedColumns(columns, config).map((column) => column.name)).toEqual(["internal_code", "name", "price"]);
    expect(config.internal_code).toEqual({ visible: true, sequence: 0, width: 180, frozen: false });
    expect(config.price.visible).toBe(false);
    expect(JSON.stringify(saved)).toBe(snapshot);
});

test("identity joins the frozen prefix without displacing existing pinned columns", () => {
    const config = identifierLayoutConfig(columns, { price: { frozen: true, sequence: 0 }, name: { width: 250 } });
    expect(frozenFirst(orderedColumns(columns, config), config).map((column) => column.name)).toEqual(["internal_code", "price", "name"]);
    expect(config.internal_code.frozen).toBe(true);
    expect(config.price.frozen).toBe(true);
    expect(config.name.width).toBe(250);
});

test("ordinary lists retain their existing personalization contract", () => {
    const saved = { name: { visible: false, sequence: 8 } };
    expect(identifierLayoutConfig(columns.slice(1), saved)).toBe(saved);
});

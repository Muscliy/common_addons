import { Component, useState, xml } from "@odoo/owl";
import { before, describe, expect, test } from "@odoo/hoot";
import { queryOne } from "@odoo/hoot-dom";
import { animationFrame } from "@odoo/hoot-mock";
import { contains, mountWithCleanup } from "@web/../tests/web_test_helpers";
import { BusinessObject, BusinessObjectVisual } from "@custom_web_components/business_object/business_object";

describe.current.tags("cwc", "business-object");

before(() => {
    odoo.loader.modules.get("@mail/../tests/mail_test_helpers")?.defineMailModels();
});

test("unknown objects use a safe default artwork and retain readable identity", async () => {
    await mountWithCleanup(BusinessObject, {
        props: { kind: "../invalid", name: "CP-001", subtitle: "CP-001", status: "待使用" },
    });
    expect(".o_cwc_object_name").toHaveText("CP-001");
    expect(".o_cwc_object_subtitle").toHaveCount(0);
    expect(".o_cwc_object_status").toHaveText("待使用");
    expect(".o_cwc_object_visual img").toHaveCount(1);
    queryOne(".o_cwc_object_visual img").dispatchEvent(new Event("error"));
    await animationFrame();
    expect(queryOne(".o_cwc_object_symbol").style.cssText).toInclude("product.svg");
    expect("button.o_cwc_business_object").toHaveCount(0);
});

test("image failures fall back to SVG and a replacement image can load", async () => {
    class Host extends Component {
        static components = { BusinessObjectVisual };
        static props = {};
        static template = xml`<BusinessObjectVisual kind="'person'" imageUrl="state.url"/>`;
        setup() { this.state = useState({ url: "/first.png" }); }
    }
    const host = await mountWithCleanup(Host);
    expect(".o_cwc_object_visual img").toHaveCount(1);
    queryOne(".o_cwc_object_visual img").dispatchEvent(new Event("error"));
    await animationFrame();
    expect(".o_cwc_object_visual img").toHaveCount(0);
    expect(queryOne(".o_cwc_object_symbol").style.cssText).toInclude("person.svg");
    host.state.url = "/replacement.png";
    await animationFrame();
    expect(".o_cwc_object_visual img").toHaveCount(1);
    expect(".o_cwc_object_symbol").toHaveCount(0);
});

test("opening an object uses a native button with its full visible name", async () => {
    let opened = 0;
    await mountWithCleanup(BusinessObject, {
        props: { kind: "person", name: "示例人员", layout: "inline", onOpen: () => opened++ },
    });
    expect("button.o_cwc_business_object").toHaveAttribute("type", "button");
    expect("button.o_cwc_business_object").toHaveText("示例人员");
    expect(queryOne("button.o_cwc_business_object").getBoundingClientRect().height >= 36).toBe(true);
    await contains("button.o_cwc_business_object").click();
    expect(opened).toBe(1);
});

test("long names wrap inside a narrow card and shared theme tokens control surfaces", async () => {
    await mountWithCleanup(BusinessObject, {
        props: { kind: "warehouse", name: "WH-" + "1234567890".repeat(12), detail: "成品存放区域" },
    });
    const card = queryOne(".o_cwc_business_object");
    card.style.width = "280px";
    card.style.setProperty("--o-theme-surface", "rgb(30, 35, 40)");
    card.style.setProperty("--o-theme-ink", "rgb(240, 240, 240)");
    expect(getComputedStyle(card).backgroundColor).toBe("rgb(30, 35, 40)");
    expect(getComputedStyle(card).color).toBe("rgb(240, 240, 240)");
    expect(card.scrollWidth <= card.clientWidth).toBe(true);
});


test("custom images fall back through category artwork to SVG and retry on kind change", async () => {
    class Host extends Component {
        static components = { BusinessObjectVisual };
        static props = {};
        static template = xml`<BusinessObjectVisual kind="state.kind" imageUrl="'/custom.png'"/>`;
        setup() { this.state = useState({ kind: "warehouse" }); }
    }
    const host = await mountWithCleanup(Host);
    queryOne(".o_cwc_object_visual img").dispatchEvent(new Event("error"));
    await animationFrame();
    expect(".o_cwc_object_visual img").toHaveCount(1);
    expect(".o_cwc_object_symbol").toHaveCount(0);
    queryOne(".o_cwc_object_visual img").dispatchEvent(new Event("error"));
    await animationFrame();
    expect(queryOne(".o_cwc_object_symbol").style.cssText).toInclude("warehouse.svg");
    host.state.kind = "department";
    await animationFrame();
    expect(".o_cwc_object_visual img").toHaveCount(1);
    expect(".o_cwc_object_symbol").toHaveCount(0);
});

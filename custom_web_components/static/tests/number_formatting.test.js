import { afterEach, beforeEach, expect, test } from "@odoo/hoot";
import { registry } from "@web/core/registry";
import { defineModels, fields, models, mountView, webModels } from "@web/../tests/web_test_helpers";
import { installNumberFormatting } from "@custom_web_components/number_formatting/number_formatting";

class NumberFormattingRecord extends models.Model {
    quantity = fields.Float({ digits: [16, 6] });
    fixed_quantity = fields.Float({ digits: [16, 6], min_display_digits: 3 });
    currency_id = fields.Many2one({ relation: "res.currency" });
    price = fields.Monetary({ currency_field: "currency_id" });

    _records = [{ id: 1, quantity: 0.7, fixed_quantity: 0.7, currency_id: 1, price: 2.5 }];
}

defineModels([
    NumberFormattingRecord,
    webModels.ResCompany,
    webModels.ResCurrency,
    webModels.ResPartner,
    webModels.ResUsers,
]);

let restoreFormatting;
beforeEach(() => {
    restoreFormatting = installNumberFormatting();
});
afterEach(() => restoreFormatting());

test("standard fields trim by default and honor fixed display options", async () => {
    await mountView({
        type: "form",
        resModel: NumberFormattingRecord._name,
        resId: 1,
        arch: `<form>
            <field name="quantity" class="trimmed-quantity"/>
            <field name="quantity" class="padded-quantity" options="{'hide_trailing_zeros': False}"/>
            <field name="fixed_quantity"/>
            <field name="currency_id" invisible="1"/>
            <field name="price" class="trimmed-price"/>
            <field name="price" class="padded-price" options="{'hide_trailing_zeros': False}"/>
        </form>`,
    });

    expect(".trimmed-quantity input").toHaveValue("0.7");
    expect(".padded-quantity input").toHaveValue("0.700000");
    expect(".o_field_widget[name='fixed_quantity'] input").toHaveValue("0.700");
    expect(".trimmed-price input").toHaveValue("2.5");
    expect(".padded-price input").toHaveValue("2.50");
    expect(".o_field_monetary .o_input span:first").toHaveText("$");
});

test("registered formatters trim integer and fractional results without changing precision", () => {
    const formatters = registry.category("formatters");
    const float = formatters.get("float");
    const options = { digits: [16, 6] };
    expect(float(-0.70001, options)).toBe("-0.70001");
    expect(float(2, options)).toBe("2");
    expect(float(0, options)).toBe("0");
    expect(float(false, options)).toBe("");
    expect(float(0.7, { ...options, minDigits: 3 })).toBe("0.700");
    expect(float(0.7, float.extractOptions({
        attrs: {},
        options: { ...options, hide_trailing_zeros: false },
    }))).toBe("0.700000");
    expect(formatters.get("monetary")(2.5, { currencyId: 1 })).toBe("$\u00a02.5");
});

test("list cells, totals and kanban fields use the same display", async () => {
    await mountView({
        type: "list",
        resModel: NumberFormattingRecord._name,
        arch: `<list><field name="quantity" digits="[16, 6]" sum="Total"/></list>`,
    });
    expect(".o_data_cell[name='quantity']").toHaveText("0.7");
    expect("tfoot .o_list_number").toHaveText("0.7");

    await mountView({
        type: "kanban",
        resModel: NumberFormattingRecord._name,
        arch: `<kanban><templates><t t-name="card">
            <span class="formatted-quantity"><field name="quantity"/></span>
        </t></templates></kanban>`,
    });
    expect(".formatted-quantity").toHaveText("0.7");
});

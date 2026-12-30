import { before, beforeEach, describe, expect, test } from "@odoo/hoot";
import {
    contains,
    mountWithCleanup,
    patchWithCleanup,
    serverState,
} from "@web/../tests/web_test_helpers";

import { cookie } from "@web/core/browser/cookie";
import { user } from "@web/core/user";
import { SwitchCompanyMenu } from "@web/webclient/switch_company_menu/switch_company_menu";

describe.current.tags("cwc", "company_switch");

before(() => {
    odoo.loader.modules.get("@mail/../tests/mail_test_helpers")?.defineMailModels();
});

const clickConfirm = () => contains(".o_switch_company_menu_buttons button:first").click();
const openCompanyMenu = () => contains(".dropdown-toggle").click();
const toggleCompany = (index) =>
    contains(`[data-company-id] [role=menuitemcheckbox]:eq(${index})`).click();
const logIntoCompany = (index) => contains(`.log_into:eq(${index})`).click();

async function createSwitchCompanyMenu() {
    patchWithCleanup(SwitchCompanyMenu, { toggleDelay: 0 });
    await mountWithCleanup(SwitchCompanyMenu);
}

function patchUserActiveCompanies(cids) {
    patchWithCleanup(
        user.activeCompanies,
        cids.map((cid) => serverState.companies.find((company) => company.id === cid))
    );
}

beforeEach(() => {
    cookie.set("cids", "1");
    serverState.companies = [
        {
            id: 1,
            name: "嘉兴雅博电器有限公司",
            sequence: 1,
            parent_id: false,
            child_ids: [2],
        },
        {
            id: 2,
            name: "嘉兴雅博精密工业有限公司",
            sequence: 2,
            parent_id: 1,
            child_ids: [],
        },
    ];
});

test("clicking a parent company name selects only that company", async () => {
    patchUserActiveCompanies([1, 2]);
    await createSwitchCompanyMenu();

    expect(user.activeCompanies.map((company) => company.id)).toEqual([1, 2]);
    await openCompanyMenu();
    await logIntoCompany(0);

    expect(cookie.get("cids")).toBe("1");
});

test("checking a parent company does not select its child company", async () => {
    patchUserActiveCompanies([1]);
    await createSwitchCompanyMenu();

    await openCompanyMenu();
    await toggleCompany(0);
    await toggleCompany(0);

    expect("[data-company-id] .fa-check-square").toHaveCount(1);
    expect("[data-company-id] .fa-square-o").toHaveCount(1);
});

test("both companies can be merged, then a company name returns to single selection", async () => {
    patchUserActiveCompanies([1]);
    await createSwitchCompanyMenu();

    await openCompanyMenu();
    await toggleCompany(1);
    await clickConfirm();
    expect(cookie.get("cids")).toBe("1-2");

    await openCompanyMenu();
    await logIntoCompany(0);
    expect(cookie.get("cids")).toBe("1");
});

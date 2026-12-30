import {
    contains,
    defineMailModels,
    openFormView,
    patchUiSize,
    SIZES,
    start,
    startServer,
} from "@mail/../tests/mail_test_helpers";
import { describe, expect, test } from "@odoo/hoot";
import { click } from "@odoo/hoot-dom";
import { registry } from "@web/core/registry";
import { user } from "@web/core/user";
import { patchWithCleanup } from "@web/../tests/web_test_helpers";

describe.current.tags("cwc", "cwc_chatter");
defineMailModels();

test("chatter shares a preference across records and keeps the thread mounted", async () => {
    await patchUiSize({ size: SIZES.SM });
    const pyEnv = await startServer();
    const [first, second] = pyEnv["res.partner"].create([{ name: "First" }, { name: "Second" }]);
    await start();
    await openFormView("res.partner", first);
    const toggle = ".cwc-chatter-toggle";
    const close = toggle + " .cwc-chatter-close";
    await contains(toggle + '[aria-expanded="true"]');
    expect(".o-mail-Form-chatter.o-aside").toHaveCount(0);
    await click(close);
    await contains(toggle + '[aria-expanded="false"]');
    expect(close).toHaveCount(0);
    expect(".o-mail-Chatter[hidden][inert]").toHaveCount(1);
    await openFormView("res.partner", second);
    await contains(toggle + '[aria-expanded="false"]');
    await click(toggle);
    await contains(toggle + '[aria-expanded="true"]');
    expect(close).toHaveCount(1);
    expect(".o-mail-Chatter[hidden]").toHaveCount(0);
});

test("a restarted service restores the preference for the same user", () => {
    const service = registry.category("services").get("cwc_chatter");
    patchWithCleanup(user, { userId: 9201 });
    const preference = service.start();
    expect(preference.state.collapsed).toBe(false);
    preference.toggle();
    expect(service.start().state.collapsed).toBe(true);
    patchWithCleanup(user, { userId: 9202 });
    expect(service.start().state.collapsed).toBe(false);
    preference.toggle();
});

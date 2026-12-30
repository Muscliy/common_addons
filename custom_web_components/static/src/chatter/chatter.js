import "@mail/chatter/web/chatter_patch";
import { Chatter } from "@mail/chatter/web_portal/chatter";
import { reactive, useRef, useState } from "@odoo/owl";
import { browser } from "@web/core/browser/browser";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { user } from "@web/core/user";
import { uniqueId } from "@web/core/utils/functions";
import { useService } from "@web/core/utils/hooks";
import { patch } from "@web/core/utils/patch";
import { session } from "@web/session";

registry.category("services").add("cwc_chatter", {
    start() {
        const key = JSON.stringify(["cwc_chatter", session.db, user.userId]);
        const state = reactive({ collapsed: browser.localStorage.getItem(key) === "1" });
        return {
            state,
            toggle() {
                state.collapsed = !state.collapsed;
                try {
                    browser.localStorage.setItem(key, state.collapsed ? "1" : "0");
                } catch {
                    // Keep the current session usable when storage is full or unavailable.
                }
            },
        };
    },
});

patch(Chatter.prototype, {
    setup() {
        super.setup(...arguments);
        const preference = useService("cwc_chatter");
        this.cwcChatterState = useState(preference.state);
        this.toggleCwcChatter = preference.toggle;
        this.cwcChatterButton = useRef("cwcChatterButton");
        this.cwcChatterId = uniqueId("cwc-chatter-");
        this.cwcChatterTitle = _t("消息与活动");
        this.cwcChatterGlyphs = Array.from(this.cwcChatterTitle);
    },

    get isCwcChatterCollapsed() {
        return Boolean(this.props.threadId && this.cwcChatterState.collapsed);
    },

    onCwcChatterKeydown(event) {
        if (event.key === "Escape" && !event.defaultPrevented && this.props.threadId &&
            !this.isCwcChatterCollapsed && this.rootRef.el?.contains(event.target)) {
            event.stopPropagation();
            this.toggleCwcChatter();
            this.cwcChatterButton.el?.focus({ preventScroll: true });
        }
    },
});

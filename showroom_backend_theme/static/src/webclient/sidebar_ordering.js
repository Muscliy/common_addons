import { onWillStart, onWillUnmount, useExternalListener, useState } from "@odoo/owl";
import { _t } from "@web/core/l10n/translation";
import { user } from "@web/core/user";
import { browser } from "@web/core/browser/browser";
import { useService } from "@web/core/utils/hooks";
import { useSortable } from "@web/core/utils/sortable_owl";

export function useSidebarOrdering(sidebar) {
    const orm = useService("orm");
    const notification = useService("notification");
    const state = useState({ canOrder: false, editing: false, saving: false, ids: [] });
    let expectedIds = [];
    let pressTimer;
    let pressOrigin;
    let suppressClick = false;
    const cancelPress = () => {
        browser.clearTimeout(pressTimer);
        pressTimer = undefined;
        pressOrigin = undefined;
    };
    useExternalListener(document, "pointerup", cancelPress);
    useExternalListener(document, "pointercancel", cancelPress);
    useExternalListener(window, "blur", cancelPress);
    useExternalListener(document, "pointermove", (event) => {
        if (pressOrigin && Math.hypot(event.clientX - pressOrigin.x, event.clientY - pressOrigin.y) > 8) cancelPress();
    });
    onWillUnmount(cancelPress);
    onWillStart(async () => {
        state.canOrder = await user.hasGroup("base.group_system");
    });
    const ordering = {
        state,
        get apps() {
            const visible = sidebar.visibleApps;
            if (!state.editing) {
                return visible;
            }
            const ranks = new Map(state.ids.map((id, index) => [id, index]));
            return [...visible].sort((a, b) => ranks.get(a.id) - ranks.get(b.id));
        },
        startPress(event) {
            suppressClick = false;
            cancelPress();
            if (!state.canOrder || state.editing || event.button !== 0 || event.isPrimary === false) return;
            pressOrigin = { x: event.clientX, y: event.clientY };
            pressTimer = browser.setTimeout(() => {
                cancelPress();
                suppressClick = true;
                ordering.begin();
            }, 600);
        },
        cancelPress,
        onContextMenu(event) {
            if (!state.canOrder) return;
            event.preventDefault();
            cancelPress();
            ordering.begin();
        },
        onRowKeydown(event) {
            if (state.canOrder && (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10"))) {
                event.preventDefault();
                ordering.begin();
            }
        },
        onClick(event) {
            if (suppressClick || state.editing) {
                event.preventDefault();
                event.stopPropagation();
                suppressClick = false;
            }
        },
        begin() {
            if (!state.canOrder || state.editing) return;
            cancelPress();
            sidebar.closeAppMenu();
            sidebar.state.isCollapsed = false;
            expectedIds = sidebar.visibleApps.map((app) => app.id);
            state.ids = [...expectedIds];
            state.editing = true;
        },
        cancel() {
            cancelPress();
            state.editing = false;
            state.ids = [];
        },
        moveBefore(id, nextId) {
            const ids = state.ids.filter((appId) => appId !== id);
            const target = nextId === null ? ids.length : ids.indexOf(nextId);
            if (target >= 0) {
                ids.splice(target, 0, id);
                state.ids = ids;
            }
        },
        onKeydown(app, event) {
            if (!["ArrowUp", "ArrowDown"].includes(event.key) || state.saving) {
                return;
            }
            event.preventDefault();
            event.stopPropagation();
            const index = state.ids.indexOf(app.id);
            const target = index + (event.key === "ArrowUp" ? -1 : 1);
            if (target >= 0 && target < state.ids.length) {
                const ids = [...state.ids];
                [ids[index], ids[target]] = [ids[target], ids[index]];
                state.ids = ids;
            }
        },
        async save() {
            if (state.saving) {
                return;
            }
            state.saving = true;
            try {
                await orm.call("ir.ui.menu", "save_sidebar_app_order", [state.ids, expectedIds]);
                await sidebar.menuService.reload();
                ordering.cancel();
                notification.add(_t("应用顺序已对全员生效"), { type: "success" });
            } finally {
                state.saving = false;
            }
        },
    };
    useSortable({
        ref: sidebar.sidebarRef,
        elements: ".o_showroom_app_row",
        handle: ".o_showroom_app_drag",
        enable: () => state.canOrder && state.editing && !state.saving,
        onDrop: ({ element, next }) => ordering.moveBefore(
            Number(element.dataset.menuId), next ? Number(next.dataset.menuId) : null
        ),
    });
    return ordering;
}

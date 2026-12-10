import { Component, onWillStart, useState } from "@odoo/owl";
import { Dialog } from "@web/core/dialog/dialog";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";

class WorkbenchDetails extends Component {
    static template = "user_workbench.Details";
    static components = { Dialog };
    static props = ["card", "open", "close", "load"];

    setup() {
        this.state = useState({ card: this.props.card, busy: false });
    }

    async page(offset) {
        this.state.busy = true;
        try {
            this.state.card = await this.props.load(this.state.card.key, offset);
        } finally {
            this.state.busy = false;
        }
    }
}

class Workbench extends Component {
    static template = "user_workbench.Home";
    static props = ["*"];

    setup() {
        this.orm = useService("orm");
        this.action = useService("action");
        this.dialog = useService("dialog");
        this.state = useState({
            data: null, draft: null, busy: false, error: "", options: {}, settings: [], dragged: null,
        });
        onWillStart(() => this.refresh());
    }

    request(method, args = []) {
        return this.orm.call("user.workbench", method, args);
    }

    async run(callback) {
        if (this.state.busy) {
            return;
        }
        this.state.busy = true;
        this.state.error = "";
        try {
            await callback();
        } catch (error) {
            this.state.error = error.data?.message || _t("Unable to load the workbench. Try refreshing.");
        } finally {
            this.state.busy = false;
        }
    }

    refresh() {
        return this.run(async () => {
            this.state.data = await this.request("get_workbench");
        });
    }

    edit() {
        return this.run(async () => {
            const editable = Object.entries(this.state.data.catalog).filter(([, item]) => item.settings);
            this.state.settings = (await Promise.all(editable.map(([key]) => this.request("get_card", [key]))))
                .flatMap((card) => card.settings || []);
            this.state.options = Object.fromEntries(
                this.state.settings.map((setting) => [setting.key, [...setting.selected]])
            );
            this.state.draft = this.state.data.cards.map((card) => card.key);
        });
    }

    toggleCard(key) {
        const draft = this.state.draft;
        this.state.draft = draft.includes(key) ? draft.filter((item) => item !== key) : [...draft, key];
    }

    toggleOption(setting, id) {
        const selected = this.state.options[setting.key];
        if (selected.includes(id)) {
            this.state.options[setting.key] = selected.filter((item) => item !== id);
        } else if (selected.length < setting.limit) {
            this.state.options[setting.key] = [...selected, id];
        }
    }

    move(key, offset) {
        const draft = this.state.draft;
        const index = draft.indexOf(key);
        const target = index + offset;
        if (target >= 0 && target < draft.length) {
            [draft[index], draft[target]] = [draft[target], draft[index]];
        }
    }

    startDrag(ev, key) {
        ev.dataTransfer.setData("text/plain", key);
        this.state.dragged = key;
    }

    drop(key) {
        const dragged = this.state.dragged;
        this.state.dragged = null;
        if (dragged && dragged !== key) {
            this.move(dragged, this.state.draft.indexOf(key) - this.state.draft.indexOf(dragged));
        }
    }

    save() {
        return this.run(async () => {
            this.state.data = await this.request("save_layout", [
                [...this.state.draft], { ...this.state.options },
            ]);
            this.cancel();
        });
    }

    reset() {
        return this.run(async () => {
            this.state.data = await this.request("reset_layout");
            this.cancel();
        });
    }

    cancel() {
        this.state.draft = null;
    }

    showCard(key, filter = false) {
        return this.run(async () => {
            const card = await this.request("get_card", [key, 0, filter]);
            this.dialog.add(WorkbenchDetails, {
                card,
                open: (action) => this.open(action),
                load: (cardKey, offset) => this.request("get_card", [cardKey, offset, filter]),
            });
        });
    }

    async open(action) {
        const request = action.workbenchRow ? await this.request("open_row", [action.workbenchRow]) : action;
        return this.action.doAction(request, { onClose: () => this.refresh() });
    }
}

registry.category("actions").add("user_workbench.home", Workbench);

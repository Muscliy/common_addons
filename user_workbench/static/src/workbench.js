import { Component, onWillStart, useState } from "@odoo/owl";
import { Dialog } from "@web/core/dialog/dialog";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { Layout } from "@web/search/layout";

const DEFAULT_PREVIEW = 5;
const MAX_PREVIEW = 15;

class WorkbenchApps extends Component {
    static template = "user_workbench.Apps";
    static components = { Dialog };
    static props = ["apps", "open", "close"];

    setup() {
        this.title = _t("All apps");
    }
}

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

class WorkbenchEditor extends Component {
    static template = "user_workbench.Editor";
    static components = { Dialog };
    static props = ["cards", "catalog", "settings", "save", "reset", "close"];

    setup() {
        this.title = _t("Edit workbench");
        this.state = useState({
            draft: this.props.cards.map((card) => card.key),
            options: Object.fromEntries(
                this.props.settings.map((setting) => [setting.key, [...setting.selected]])
            ),
            dragged: null,
            busy: false,
            error: "",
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
        const draft = this.state.draft;
        const from = draft.indexOf(this.state.dragged);
        this.state.dragged = null;
        if (from !== -1 && draft[from] !== key) {
            const target = draft.indexOf(key);
            const [card] = draft.splice(from, 1);
            draft.splice(target, 0, card);
        }
    }

    async apply(callback) {
        if (this.state.busy) {
            return;
        }
        this.state.busy = true;
        this.state.error = "";
        try {
            await callback();
            this.props.close();
        } catch (error) {
            this.state.error = error.data?.message || _t("Unable to save the workbench layout. Try again.");
        } finally {
            this.state.busy = false;
        }
    }

    save() {
        return this.apply(() => this.props.save([...this.state.draft], { ...this.state.options }));
    }

    reset() {
        return this.apply(() => this.props.reset());
    }
}

class Workbench extends Component {
    static template = "user_workbench.Home";
    static components = { Layout };
    static props = ["*"];

    setup() {
        this.orm = useService("orm");
        this.action = useService("action");
        this.dialog = useService("dialog");
        this.menu = useService("menu");
        this.state = useState({ data: null, busy: false, error: "" });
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

    async update(method, args) {
        this.state.data = await this.request(method, args);
    }

    refresh() {
        return this.run(() => this.update("get_workbench"));
    }

    edit() {
        return this.run(async () => {
            const { catalog, cards } = this.state.data;
            const editable = Object.entries(catalog).filter(([, item]) => item.settings);
            const settings = (await Promise.all(editable.map(([key]) => this.request("get_card", [key]))))
                .flatMap((card) => card.settings || []);
            this.dialog.add(WorkbenchEditor, {
                cards,
                catalog,
                settings,
                save: (keys, options) => this.update("save_layout", [keys, options]),
                reset: () => this.update("reset_layout"),
            });
        });
    }

    previewRows(card) {
        const limit = Number.isInteger(card.preview) && card.preview > 0 ? card.preview : DEFAULT_PREVIEW;
        return card.rows.slice(0, Math.min(limit, MAX_PREVIEW));
    }

    get shortcuts() {
        return this.state.data.cards.filter((card) => card.action);
    }

    get apps() {
        return this.menu.getApps().filter((app) => app.actionID);
    }

    get settingsApp() {
        return this.apps.find((app) => app.xmlid === "base.menu_administration");
    }

    showApps() {
        this.dialog.add(WorkbenchApps, {
            apps: this.apps,
            open: (app) => this.menu.selectMenu(app),
        });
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

import { browser } from "@web/core/browser/browser";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { CharField, charField } from "@web/views/fields/char/char_field";

export class IdentifierField extends CharField {
    static template = "custom_web_components.IdentifierField";

    setup() {
        super.setup();
        this.action = useService("action");
        this.notification = useService("notification");
    }

    get hasValue() {
        return Boolean(this.props.record.data[this.props.name]);
    }

    async copy() {
        const value = this.input.el?.value ?? this.props.record.data[this.props.name];
        if (!value) {
            return;
        }
        try {
            await browser.navigator.clipboard.writeText(value);
            this.notification.add(_t("已复制"), { type: "success" });
        } catch {
            this.notification.add(_t("复制失败，请选中编码手动复制。"), { type: "warning" });
        }
    }

    async open() {
        const { record } = this.props;
        const current = await this.action.currentAction;
        const form = current?.res_model === record.resModel
            ? current.views?.find(([, type]) => type === "form")
            : undefined;
        return this.action.doAction({
            type: "ir.actions.act_window",
            res_model: record.resModel,
            res_id: record.resId,
            views: [form || [false, "form"]],
            context: record.context,
            target: "current",
        });
    }
}

registry.category("fields").add("cwc_identifier", { ...charField, component: IdentifierField });

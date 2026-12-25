import { browser } from "@web/core/browser/browser";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { CharField, charField } from "@web/views/fields/char/char_field";

export class IdentifierField extends CharField {
    static props = {
        ...CharField.props,
        targetField: { type: String, optional: true },
        targetForm: { type: String, optional: true },
    };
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

    get destination() {
        const { record, targetField } = this.props;
        if (targetField) {
            const related = record.data[targetField];
            return {
                model: record.fields[targetField].relation,
                id: related?.id,
            };
        }
        return { model: record.resModel, id: record.resId };
    }

    get canOpen() {
        return this.hasValue && Boolean(this.destination.id);
    }

    async open() {
        const { record } = this.props;
        const destination = this.destination;
        if (!destination.id) {
            return;
        }
        const current = await this.action.currentAction;
        const form = current?.res_model === destination.model
            ? current.views?.find(([, type]) => type === "form")
            : undefined;
        return this.action.doAction({
            type: "ir.actions.act_window",
            res_model: destination.model,
            res_id: destination.id,
            views: [form || [false, "form"]],
            context: { ...record.context, ...(this.props.targetForm ? { form_view_ref: this.props.targetForm } : {}) },
            target: "current",
        });
    }
}

registry.category("fields").add("cwc_identifier", {
    ...charField,
    component: IdentifierField,
    extractProps: (fieldInfo) => ({
        ...charField.extractProps(fieldInfo),
        targetField: fieldInfo.options.target_field,
        targetForm: fieldInfo.options.target_form,
    }),
});

import { registry } from "@web/core/registry";
import { patch } from "@web/core/utils/patch";
import { Field } from "@web/views/fields/field";
import { FloatField } from "@web/views/fields/float/float_field";
import { MonetaryField } from "@web/views/fields/monetary/monetary_field";
import "@web/views/fields/formatters";

export function installNumberFormatting() {
    const unpatchField = patch(Field.prototype, {
        get fieldComponentProps() {
            const props = super.fieldComponentProps;
            const { component } = this.field;
            const isFloat = component === FloatField || component.prototype instanceof FloatField;
            if (!isFloat && component !== MonetaryField) {
                return props;
            }
            const nodeOptions = this.props.fieldInfo?.options;
            if (nodeOptions?.hide_trailing_zeros !== undefined || this.props.trailingZeros !== undefined) {
                return props;
            }
            const field = props.record.fields[props.name];
            return {
                ...props,
                trailingZeros: Boolean(props.minDigits || field.min_display_digits),
            };
        },
    });

    const formatters = registry.category("formatters");
    const originalFormatters = ["float", "float_factor", "monetary"].map((name) => {
        const original = formatters.get(name);
        const formatter = (value, options = {}) =>
            original(value, {
                ...options,
                trailingZeros: options.trailingZeros ?? Boolean(
                    options.minDigits || options.field?.min_display_digits
                ),
            });
        formatter.extractOptions = (fieldInfo) => {
            const options = original.extractOptions(fieldInfo);
            if (fieldInfo.options.hide_trailing_zeros === undefined) {
                delete options.trailingZeros;
            }
            return options;
        };
        formatters.add(name, formatter, { force: true });
        return [name, original];
    });

    return () => {
        unpatchField();
        for (const [name, formatter] of originalFormatters) {
            formatters.add(name, formatter, { force: true });
        }
    };
}

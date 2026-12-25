import { frozenFirst, orderedColumns } from "@custom_web_components/utils/list_layout";

/** Identity remains visible and first even when an older personal layout is restored. */
export function identifierLayoutConfig(columns, config) {
    const identifiers = columns.filter((column) => column.type === "field" && column.widget === "cwc_identifier");
    if (!identifiers.length) {
        return config;
    }
    const names = new Set(identifiers.map((column) => column.name));
    const ordered = frozenFirst(orderedColumns(columns, config), config);
    const hasFrozen = columns.some((column) => config[column.name]?.frozen === true);
    const result = { ...config };
    [...identifiers, ...ordered.filter((column) => !names.has(column.name))].forEach((column, sequence) => {
        if (column.type !== "field" || !column.name) {
            return;
        }
        result[column.name] = { ...config[column.name], sequence };
        if (names.has(column.name)) {
            result[column.name].visible = true;
            result[column.name].frozen = hasFrozen;
        }
    });
    return result;
}

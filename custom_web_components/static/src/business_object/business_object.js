import { Component, onWillUpdateProps, useState } from "@odoo/owl";

export const BUSINESS_OBJECT_TYPES = Object.freeze({
    person: "人员",
    department: "部门",
    product: "产品",
    equipment: "设备",
    warehouse: "仓库",
    carton: "纸箱",
});

export class BusinessObjectVisual extends Component {
    static template = "custom_web_components.BusinessObjectVisual";
    static props = {
        kind: String,
        imageUrl: { type: String, optional: true },
    };

    setup() {
        this.state = useState({ imageFailed: false, artworkFailed: false });
        onWillUpdateProps((next) => {
            if (next.imageUrl !== this.props.imageUrl || next.kind !== this.props.kind) {
                this.state.imageFailed = false;
                this.state.artworkFailed = false;
            }
        });
    }

    get kind() {
        return Object.hasOwn(BUSINESS_OBJECT_TYPES, this.props.kind) ? this.props.kind : "product";
    }

    get imageUrl() {
        if (this.props.imageUrl && !this.state.imageFailed) {
            return this.props.imageUrl;
        }
        if (this.kind !== "person" && !this.state.artworkFailed) {
            return `/custom_web_components/static/src/img/business_object/${this.kind}-rendered-v1.png`;
        }
        return "";
    }

    onImageError() {
        if (this.props.imageUrl && !this.state.imageFailed) {
            this.state.imageFailed = true;
        } else {
            this.state.artworkFailed = true;
        }
    }

    get iconStyle() {
        return `--cwc-object-icon: url('/custom_web_components/static/src/img/business_object/${this.kind}.svg')`;
    }
}

export class BusinessObject extends Component {
    static template = "custom_web_components.BusinessObject";
    static components = { BusinessObjectVisual };
    static props = {
        kind: String,
        name: String,
        subtitle: { type: String, optional: true },
        detail: { type: String, optional: true },
        imageUrl: { type: String, optional: true },
        status: { type: String, optional: true },
        layout: { type: String, optional: true, validate: (value) => ["card", "inline"].includes(value) },
        onOpen: { type: Function, optional: true },
    };
    static defaultProps = { layout: "card" };

    open() {
        return this.props.onOpen?.();
    }
}

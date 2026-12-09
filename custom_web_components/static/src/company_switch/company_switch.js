/** @odoo-module **/

import { patch } from "@web/core/utils/patch";
import { CompanySelector } from "@web/webclient/switch_company_menu/switch_company_menu";

patch(CompanySelector.prototype, {
    switchCompany(mode, companyId) {
        if (mode !== "loginto" && mode !== "toggle") {
            return super.switchCompany(mode, companyId);
        }
        if (!this._isCompanyAllowed(companyId)) {
            return;
        }
        if (mode === "loginto") {
            this.selectedCompaniesIds.splice(0, this.selectedCompaniesIds.length, companyId);
            this.apply();
            this.dropdownState.close?.();
            return;
        }
        const index = this.selectedCompaniesIds.indexOf(companyId);
        if (index === -1) {
            this.selectedCompaniesIds.push(companyId);
        } else {
            this.selectedCompaniesIds.splice(index, 1);
        }
    },
});

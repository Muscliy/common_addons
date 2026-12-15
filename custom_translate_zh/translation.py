from odoo import api, models
from odoo.tools.translate import TranslationImporter


class ChineseTranslation(models.AbstractModel):
    _name = "custom.translate.zh"
    _description = "简体中文翻译同步"

    @api.model
    def _sync_installed_modules(self):
        """Fill missing Chinese translations for installed modules."""
        lang = "zh_CN"
        if not self.env["res.lang"]._lang_get(lang):
            return []

        catalogs = ("mrp", "hr_appraisal_oca")
        installed = self.env["ir.module.module"].search([
            ("name", "in", catalogs),
            ("state", "=", "installed"),
        ]).mapped("name")
        importer = TranslationImporter(self.env.cr, verbose=False)
        for module in installed:
            importer.load_file(f"custom_translate_zh/translations/{module}.po", lang)
        importer.save()
        return sorted(installed)

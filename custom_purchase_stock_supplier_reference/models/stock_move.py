from odoo import api, fields, models


class StockMove(models.Model):
    _inherit = "stock.move"

    abt_supplier_product_code = fields.Char(
        string="供应商料号", compute="_compute_supplier_product_code", compute_sudo=False,
    )

    @api.depends("product_id", "purchase_line_id.product_id", "purchase_line_id.abt_supplier_product_code")
    def _compute_supplier_product_code(self):
        for move in self:
            line = move.purchase_line_id
            move.abt_supplier_product_code = (
                line.abt_supplier_product_code if line and line.product_id == move.product_id else False
            )


class StockMoveLine(models.Model):
    _inherit = "stock.move.line"

    abt_supplier_product_code = fields.Char(
        string="供应商料号", compute="_compute_supplier_product_code", compute_sudo=False,
    )

    @api.depends("product_id", "move_id.product_id", "move_id.abt_supplier_product_code")
    def _compute_supplier_product_code(self):
        for line in self:
            line.abt_supplier_product_code = (
                line.move_id.abt_supplier_product_code
                if line.move_id and line.product_id == line.move_id.product_id else False
            )

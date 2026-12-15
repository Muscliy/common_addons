from odoo import fields, models


class PurchaseOrderLine(models.Model):
    _inherit = "purchase.order.line"

    abt_supplier_product_code = fields.Char(
        string="供应商料号", related="selected_seller_id.product_code",
        readonly=True, compute_sudo=False,
        help="来自当前原生已选供应商资料的产品料号，与本系统物料编码及供应商档案编号分别维护。",
    )

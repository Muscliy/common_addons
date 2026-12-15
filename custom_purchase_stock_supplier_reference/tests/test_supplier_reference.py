from lxml import etree

from odoo import fields
from odoo.tests import TransactionCase, tagged
from odoo.tools.safe_eval import safe_eval


@tagged("post_install", "-at_install")
class TestSupplierReference(TransactionCase):
    def setUp(self):
        super().setUp()
        self.vendor, self.other_vendor = self.env["res.partner"].create([
            {"name": "料号验证供应商甲", "is_company": True, "supplier_rank": 1},
            {"name": "料号验证供应商乙", "is_company": True, "supplier_rank": 1},
        ])
        self.product = self.env["product.product"].create({
            "name": "采购料号验证产品", "type": "consu", "is_storable": True,
            "default_code": "INTERNAL-19",
        })
        for field, value in (("kingdee_code", "ERP-19"), ("kingdee_old_code", "CLIENT-19")):
            if field in self.product._fields:
                self.product[field] = value
        self.env["product.supplierinfo"].create([
            {"partner_id": self.vendor.id, "product_tmpl_id": self.product.product_tmpl_id.id,
             "min_qty": 1, "price": 3, "product_code": "000-A"},
            {"partner_id": self.vendor.id, "product_tmpl_id": self.product.product_tmpl_id.id,
             "min_qty": 10, "price": 2, "product_code": "001-A-BOX"},
            {"partner_id": self.other_vendor.id, "product_tmpl_id": self.product.product_tmpl_id.id,
             "min_qty": 1, "price": 4, "product_code": "000-B"},
        ])
        self.order = self.env["purchase.order"].create({
            "partner_id": self.vendor.id, "origin": "ORIGIN-SUPPLIER-19",
        })
        self.line = self.env["purchase.order.line"].create({
            "order_id": self.order.id, "product_id": self.product.id, "product_qty": 5,
            "product_uom_id": self.product.uom_id.id, "date_planned": fields.Datetime.now(),
        })

    def test_native_vendor_and_quantity_selection_preserves_identifiers_and_price(self):
        identity = {key: self.product[key] for key in ("default_code", "kingdee_code", "kingdee_old_code")
                    if key in self.product._fields}
        price = self.line.price_unit
        self.assertEqual(self.line.abt_supplier_product_code, "000-A")
        self.assertEqual(self.line.price_unit, price)
        self.line.product_qty = 20
        self.assertEqual(self.line.abt_supplier_product_code, "001-A-BOX")
        self.order.partner_id = self.other_vendor
        self.assertEqual(self.line.abt_supplier_product_code, "000-B")
        self.assertEqual(self.line.abt_supplier_product_code, self.line.selected_seller_id.product_code)
        self.assertEqual({key: self.product[key] for key in identity}, identity)

    def test_no_fallback_to_internal_code_when_supplier_code_missing(self):
        self.line.selected_seller_id.product_code = False
        self.line.invalidate_recordset(["abt_supplier_product_code"])
        self.assertFalse(self.line.abt_supplier_product_code)
        self.assertEqual(self.product.default_code, "INTERNAL-19")
        self.line.product_id = False
        self.assertFalse(self.line.abt_supplier_product_code)

    def test_confirmed_order_receipt_and_detailed_operation_show_same_code(self):
        self.order.button_confirm()
        move = self.line.move_ids[:1]
        self.assertTrue(move)
        self.assertEqual(move.abt_supplier_product_code, self.line.abt_supplier_product_code)
        detail = self.env["stock.move.line"].create({
            "move_id": move.id, "picking_id": move.picking_id.id, "product_id": self.product.id,
            "product_uom_id": self.product.uom_id.id, "location_id": move.location_id.id,
            "location_dest_id": move.location_dest_id.id, "quantity": 1,
        })
        self.assertEqual(detail.abt_supplier_product_code, "000-A")
        manual = move.copy({"purchase_line_id": False})
        self.assertFalse(manual.abt_supplier_product_code)

    def test_wrong_receipt_product_does_not_display_another_product_vendor_code(self):
        self.order.button_confirm()
        move = self.line.move_ids[:1]
        other_product = self.product.copy({"default_code": "OTHER-INTERNAL-19"})
        move.product_id = other_product
        self.assertFalse(move.abt_supplier_product_code)

    def test_views_and_search_preserve_native_references(self):
        for xmlid in ("purchase.view_purchase_order_filter", "purchase.purchase_order_view_search"):
            arch = etree.fromstring(self.order.get_view(
                view_id=self.env.ref(xmlid).id, view_type="search",
            )["arch"])
            expression = arch.xpath("//field[@name='name']/@filter_domain")[0]
            domain = safe_eval(expression, {"self": self.order.origin})
            self.assertIn(self.order, self.order.search(domain))
            self.assertIn("partner_ref", expression)
        arch = etree.fromstring(self.order.get_view(
            view_id=self.env.ref("purchase.purchase_order_form").id, view_type="form",
        )["arch"])
        self.assertTrue(arch.xpath("//field[@name='order_line']/list//field[@name='abt_supplier_product_code']"))

    def test_expired_or_other_company_offer_is_not_used(self):
        company = self.env["res.company"].create({"name": "料号验证其他公司"})
        self.env["product.supplierinfo"].create([
            {"partner_id": self.vendor.id, "product_tmpl_id": self.product.product_tmpl_id.id,
             "min_qty": 1, "price": 0, "sequence": 0, "product_code": "EXPIRED-CODE",
             "date_end": "2001-01-01"},
            {"partner_id": self.vendor.id, "product_tmpl_id": self.product.product_tmpl_id.id,
             "min_qty": 1, "price": 0, "sequence": 0, "product_code": "FOREIGN-CODE",
             "company_id": company.id},
        ])
        self.line.invalidate_recordset(["selected_seller_id", "abt_supplier_product_code"])
        self.assertEqual(self.line.abt_supplier_product_code, "000-A")

    def test_stock_user_reads_receipt_reference_without_extra_rights(self):
        self.order.button_confirm()
        user = self.env["res.users"].create({
            "name": "料号验证仓库用户", "login": "supplier_reference_stock_reader",
            "company_id": self.env.company.id, "company_ids": [(6, 0, self.env.company.ids)],
            "group_ids": [(6, 0, [self.env.ref("stock.group_stock_user").id])],
        })
        move = self.line.move_ids[:1].with_user(user)
        self.assertEqual(move.abt_supplier_product_code, "000-A")
        self.assertFalse(move._fields["abt_supplier_product_code"].compute_sudo)

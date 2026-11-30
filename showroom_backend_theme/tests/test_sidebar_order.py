import json
import os
from unittest.mock import patch

from odoo import Command
from odoo.exceptions import AccessError, UserError, ValidationError
from odoo.tests import HttpCase, TransactionCase, new_test_user, tagged

from odoo.addons.showroom_backend_theme.models.sidebar_order import ORDER_PARAMETER


@tagged('post_install', '-at_install')
class TestSidebarOrder(TransactionCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.admin = new_test_user(
            cls.env, login='sidebar_order_admin', groups='base.group_user,base.group_system',
        )
        cls.employee = new_test_user(cls.env, login='sidebar_order_employee', groups='base.group_user')
        cls.action = cls.env['ir.actions.act_window'].create({
            'name': 'Sidebar order fixture', 'res_model': 'res.partner',
        })
        cls.apps = cls.env['ir.ui.menu'].create([
            {'name': f'Sidebar {index}', 'sequence': 100 + index,
             'action': f'ir.actions.act_window,{cls.action.id}'}
            for index in range(3)
        ])
        cls.menu = cls.env['ir.ui.menu'].with_user(cls.admin)

    def setUp(self):
        super().setUp()
        self.env['ir.config_parameter'].sudo().set_param(ORDER_PARAMETER, '[]')

    def test_saved_order_is_global_and_survives_source_sequence_changes(self):
        original = self.menu._sidebar_visible_app_ids()
        ordered = list(reversed(original))
        self.assertTrue(self.menu.save_sidebar_app_order(ordered, original))
        employee_ids = self.menu.with_user(self.employee)._sidebar_visible_app_ids()
        self.assertEqual(employee_ids, [item for item in ordered if item in employee_ids])
        self.apps[0].sequence = -100
        self.assertEqual(self.menu._sidebar_visible_app_ids(), ordered)

    def test_only_system_administrators_may_save(self):
        ids = self.menu._sidebar_visible_app_ids()
        with self.assertRaises(AccessError):
            self.menu.with_user(self.employee).save_sidebar_app_order(ids, ids)
        self.assertEqual(self.env['ir.config_parameter'].sudo().get_param(ORDER_PARAMETER), '[]')

    def test_invalid_and_stale_orders_do_not_overwrite_configuration(self):
        original = self.menu._sidebar_visible_app_ids()
        ordered = list(reversed(original))
        self.menu.save_sidebar_app_order(ordered, original)
        for invalid in (original[:-1], original + original[:1], ['1'], [True]):
            with self.subTest(invalid=invalid), self.assertRaises(ValidationError):
                self.menu.save_sidebar_app_order(invalid, ordered)
        with self.assertRaises(UserError):
            self.menu.save_sidebar_app_order(original, original)
        self.assertEqual(self.menu._sidebar_visible_app_ids(), ordered)

    def test_invisible_apps_cannot_be_injected_and_remain_in_saved_order(self):
        group = self.env['res.groups'].create({'name': 'Sidebar private fixture'})
        hidden = self.env['ir.ui.menu'].create({
            'name': 'Private app', 'action': f'ir.actions.act_window,{self.action.id}',
            'group_ids': [Command.set(group.ids)],
        })
        original = self.menu._sidebar_visible_app_ids()
        self.assertNotIn(hidden.id, original)
        with self.assertRaises(ValidationError):
            self.menu.save_sidebar_app_order([*original, hidden.id], original)
        self.env['ir.config_parameter'].sudo().set_param(
            ORDER_PARAMETER, json.dumps([hidden.id, *original]),
        )
        ordered = list(reversed(original))
        self.menu.save_sidebar_app_order(ordered, original)
        saved = json.loads(self.env['ir.config_parameter'].sudo().get_param(ORDER_PARAMETER))
        self.assertEqual(saved, [hidden.id, *ordered])
        self.assertNotIn(hidden.id, self.menu._sidebar_visible_app_ids())


@tagged('post_install', '-at_install')
class TestSidebarOrderBrowser(HttpCase):
    def test_sidebar_regressions(self):
        with patch.dict(os.environ, {'TYH_RUNTIME': 'local'}):
            self.browser_js(
                '/web/tests?headless&loglevel=2&preset=desktop&filter=showroom_sidebar',
                '', '', login='admin', timeout=180,
                success_signal='[HOOT] Test suite succeeded',
            )

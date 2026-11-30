import json

from odoo import api, models
from odoo.exceptions import AccessError, UserError, ValidationError

ORDER_PARAMETER = 'showroom_backend_theme.sidebar_app_order'
EXCLUDED_APPS = {'base.menu_administration', 'base.menu_management'}


class IrUiMenu(models.Model):
    _inherit = 'ir.ui.menu'

    @api.model
    def _sidebar_saved_order(self) -> list[int]:
        value = self.env['ir.config_parameter'].sudo().get_param(ORDER_PARAMETER, '[]')
        try:
            order = json.loads(value)
        except (ValueError, TypeError):
            return []
        if not isinstance(order, list) or any(type(item) is not int for item in order):
            return []
        return list(dict.fromkeys(order))

    def load_web_menus(self, debug: bool) -> dict:
        menus = super().load_web_menus(debug)
        order = self._sidebar_saved_order()
        ranks = {menu_id: index for index, menu_id in enumerate(order)}
        # Copy the root: the original children can originate from an ORM cache.
        menus['root'] = dict(menus['root'])
        menus['root']['children'] = sorted(
            menus['root']['children'], key=lambda menu_id: ranks.get(menu_id, len(ranks)),
        )
        return menus

    @api.model
    def _sidebar_visible_app_ids(self) -> list[int]:
        menus = self.load_web_menus(False)
        return [
            menu_id for menu_id in menus['root']['children']
            if menus[menu_id]['actionID'] and menus[menu_id]['xmlid'] not in EXCLUDED_APPS
        ]

    @api.model
    def save_sidebar_app_order(self, menu_ids: list[int], expected_ids: list[int]) -> bool:
        if not self.env.user.has_group('base.group_system'):
            raise AccessError(self.env._('只有系统管理员可以调整全局应用顺序。'))
        for order in (menu_ids, expected_ids):
            if (
                not isinstance(order, list) or len(order) > 1000
                or any(type(menu_id) is not int for menu_id in order)
                or len(order) != len(set(order))
            ):
                raise ValidationError(self.env._('应用顺序必须包含不重复的菜单编号。'))
        # Serialize configuration writes, including the initial creation of the parameter.
        self.env.cr.execute('SELECT pg_advisory_xact_lock(hashtext(%s))', [ORDER_PARAMETER])
        self.env['ir.config_parameter'].invalidate_model()
        self.env.registry.clear_cache()
        current_ids = self._sidebar_visible_app_ids()
        if set(menu_ids) != set(current_ids):
            raise ValidationError(self.env._('只能调整当前可见的侧边栏应用，请刷新后重试。'))
        if expected_ids != current_ids:
            raise UserError(self.env._('应用顺序已被其他管理员修改，请刷新后重试。'))
        saved = self._sidebar_saved_order()
        # Keep previously ordered but currently invisible applications in their slots.
        replacements = iter(menu_ids)
        visible = set(current_ids)
        merged = [next(replacements) if menu_id in visible else menu_id for menu_id in saved]
        merged.extend(replacements)
        self.env['ir.config_parameter'].sudo().set_param(ORDER_PARAMETER, json.dumps(merged))
        return True

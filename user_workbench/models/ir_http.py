from odoo import models
from odoo.http import request


class IrHttp(models.AbstractModel):
    _inherit = 'ir.http'

    def session_info(self):
        info = super().session_info()
        if request.session.uid and info.get('is_internal_user'):
            home = self.env['user.workbench']._default_home()
            if home:
                info['home_action_id'] = home.id
        return info

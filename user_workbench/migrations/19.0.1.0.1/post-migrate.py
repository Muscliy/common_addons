from odoo import SUPERUSER_ID, api


def migrate(cr, version):
    env = api.Environment(cr, SUPERUSER_ID, {})
    if not env['res.lang']._get_data(code='zh_CN').id:
        return
    for xmlid in ('user_workbench.menu_workbench', 'user_workbench.action_workbench'):
        record = env.ref(xmlid).with_context(lang='zh_CN')
        if record.name == '我的工作台':
            record.update_field_translations('name', {'zh_CN': '工作台'})

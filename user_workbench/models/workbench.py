from odoo import api, models
from odoo.exceptions import AccessError, ValidationError


class UserWorkbench(models.AbstractModel):
    _name = 'user.workbench'
    _description = 'Personal Workbench'

    @api.model
    def _default_home(self):
        """An installation can opt in without changing existing user Home Actions."""
        return self.env['ir.actions.client']

    @api.model
    def _check_internal(self):
        if not self.env.user._is_internal():
            raise AccessError(self.env._('Only internal users can open the workbench.'))

    @api.model
    def _preference(self):
        return self.env['web.component.preference']

    @api.model
    def _card_definitions(self):
        """Return ordered card metadata. Hidden cards remain available in the editor."""
        return {}

    @api.model
    def _card_content(self, key, options, *, full=False, offset=0, filter_key=False):
        return {'rows': []}

    @api.model
    def _notices(self):
        return []

    @api.model
    def _normalize_options(self, options):
        if not isinstance(options, dict) or options:
            raise ValidationError(self.env._('Invalid workbench options.'))
        return {}

    @api.model
    def _saved_options(self, config):
        try:
            return self._normalize_options(config.get('options', {}))
        except ValidationError:
            return self._normalize_options({})

    @api.model
    def _layout(self, config, definitions):
        keys = config.get('cards')
        if not isinstance(keys, list):
            return [key for key, definition in definitions.items() if definition.get('default', True)]
        return list(dict.fromkeys(key for key in keys if isinstance(key, str) and key in definitions))

    @api.model
    def get_workbench(self):
        self._check_internal()
        definitions = self._card_definitions()
        pref = self._preference().get_preference('workbench', self._name)
        config = pref or {}
        options = self._saved_options(config)
        keys = self._layout(config, definitions)
        return {
            'catalog': definitions,
            'cards': [
                {'key': key, **definitions[key], **self._card_content(key, options)}
                for key in keys
            ],
            'notices': self._notices(),
        }

    @api.model
    def get_card(self, key, offset=0, filter_key=False):
        self._check_internal()
        definitions = self._card_definitions()
        if not isinstance(key, str) or key not in definitions:
            raise AccessError(self.env._('This workbench card is unavailable.'))
        pref = self._preference().get_preference('workbench', self._name)
        options = self._saved_options(pref or {})
        if type(offset) is not int or not 0 <= offset <= 1_000_000:
            raise ValidationError(self.env._('Invalid workbench page.'))
        content = self._card_content(key, options, full=True, offset=offset, filter_key=filter_key)
        return {'key': key, **definitions[key], **content}

    @api.model
    def open_row(self, key):
        self._check_internal()
        return self._open_row(key)

    @api.model
    def _open_row(self, key):
        raise AccessError(self.env._('This workbench item is unavailable.'))

    @api.model
    def save_layout(self, keys, options):
        self._check_internal()
        definitions = self._card_definitions()
        if (
            not isinstance(keys, list)
            or len(keys) > len(definitions)
            or any(not isinstance(key, str) or key not in definitions for key in keys)
            or len(set(keys)) != len(keys)
        ):
            raise ValidationError(self.env._('Invalid workbench card selection.'))
        config = {'cards': keys, 'options': self._normalize_options(options)}
        self._preference().save_preference('workbench', self._name, config=config)
        return self.get_workbench()

    @api.model
    def reset_layout(self):
        self._check_internal()
        self._preference().reset_preference('workbench', self._name)
        return self.get_workbench()

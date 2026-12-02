import os
from unittest.mock import patch

from odoo.tests import HttpCase, tagged

from .test_playground import LOCAL_ENV


@tagged('post_install', '-at_install')
class TestBusinessObjectBrowser(HttpCase):
    def test_catalog_objects_light_dark_and_mobile(self):
        action = self.env.ref('custom_web_components.action_component_catalog')
        code = r'''
            (async () => {
                const wait = async predicate => {
                    for (let i = 0; i < 200; i++) {
                        if (predicate()) return;
                        await new Promise(resolve => setTimeout(resolve, 50));
                    }
                    throw new Error('Business objects did not render');
                };
                const check = (value, message) => { if (!value) throw new Error(message); };
                await wait(() => document.querySelector('.o_cwc_catalog_search input'));
                const search = document.querySelector('.o_cwc_catalog_search input');
                search.value = '业务对象';
                search.dispatchEvent(new Event('input', { bubbles: true }));
                await wait(() => document.querySelectorAll('.o_cwc_component_entry').length === 1);
                const root = document.querySelector('.o_cwc_object_examples');
                check(root.querySelectorAll('.o_cwc_business_object').length === 6, 'Five objects and inline sample');
                await wait(() => [...root.querySelectorAll('img')].every(img => img.complete && img.naturalWidth));
                check(root.querySelectorAll('img').length === 4, 'Four realistic object images; no generated people');
                for (const image of root.querySelectorAll('img')) {
                    check(getComputedStyle(image).objectFit === 'contain', 'Artwork is not cropped');
                    const containerStyle = getComputedStyle(image.parentElement);
                    check(containerStyle.backgroundColor === 'rgba(0, 0, 0, 0)', 'No colored background tile');
                }
                for (const symbol of root.querySelectorAll('.o_cwc_object_symbol')) {
                    const mask = getComputedStyle(symbol).maskImage;
                    check(mask !== 'none', 'SVG mask is active');
                    const url = mask.match(/url\(["']?(.*?)["']?\)/)[1];
                    check((await fetch(url)).ok, 'SVG asset is accessible');
                }
                await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                const viewport = document.documentElement.clientWidth;
                for (const card of root.querySelectorAll('.o_cwc_business_object')) {
                    const rect = card.getBoundingClientRect();
                    check(rect.left >= 0 && rect.right <= viewport + 1, 'Card fits viewport');
                    check(card.scrollWidth <= card.clientWidth + 1, 'Card contents fit');
                }
                check(document.documentElement.scrollWidth <= viewport + 1, 'Page has no horizontal overflow');
                console.log('test successful');
            })();
        '''
        with patch.dict(os.environ, LOCAL_ENV):
            for scheme, width in [('light', 1366), ('dark', 1366), ('light', 390), ('dark', 390)]:
                with self.subTest(scheme=scheme, width=width):
                    self.browser_size = f'{width}x1000'
                    self.browser_js(
                        f'/odoo/action-{action.id}', code, login='admin', timeout=90,
                        cookies={'color_scheme': scheme},
                    )

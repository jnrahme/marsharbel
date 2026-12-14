// Advisory spacing ratchet. Core rules only: no plugins, no custom syntax.
//
// declaration-property-unit-disallowed-list has no per-value exception, so
// this config disallows every px on the spacing properties below. Unitless 0
// is not a px unit, so `margin: 0` is already allowed. 0px and a 1px hairline
// are still reported here; scripts/qa/check_css_spacing.mjs drops those two
// lengths before counting. 1px is a real hairline in this tree
// (storybook.css uses `padding-bottom: 1px`). Any other px length counts,
// including inside calc() or max(). -1px is not a hairline: the visually
// hidden offset in same-page-switcher.css stays in the baseline.
//
// home.css is generated from styles.css by scripts/build-home-css.mjs
// (PurgeCSS, then esbuild). Lint the source. Counting the output would
// record the same spacing twice and would fight the generator.
// scripts/qa/fixtures/css-spacing/ is unit-test input, not site CSS.

module.exports = {
  ignoreFiles: [
    'home.css',
    'scripts/qa/fixtures/css-spacing/**',
    '**/node_modules/**',
  ],
  rules: {
    'declaration-property-unit-disallowed-list': {
      '/^margin/': ['px'],
      '/^padding/': ['px'],
      '/^gap/': ['px'],
      '/^inset/': ['px'],
      // Longhands that do not match the gap* prefix.
      'row-gap': ['px'],
      'column-gap': ['px'],
    },
  },
};

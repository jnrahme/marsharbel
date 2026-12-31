const path = require('node:path');

// Hostinger serves the -v3 names outside Git. The published fonts and the
// tracked -v2 files have the same bytes. Measure Arabic with those letters.
module.exports = function arabicLetters(target) {
  return target.route(/\/media\/fonts\/noto-(naskh|sans)-arabic-arabic-v3\.woff2(?:\?|$)/, route => {
    const name = path.basename(new URL(route.request().url()).pathname).replace('-v3', '-v2');
    return route.fulfill({ contentType: 'font/woff2', path: path.join(__dirname, '../../media/fonts', name) });
  });
};

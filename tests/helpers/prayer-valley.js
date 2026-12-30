// Expected library routes, independent of the generated HTML and the server configuration.
const prefixes = ['']; // Arabic retains the library from the rooms release.
const paths = prefixes.map(prefix => prefix + '/prayer-library');
const languages = prefixes.map(prefix => prefix.slice(1) || 'en');
module.exports = { prefixes, paths, languages };

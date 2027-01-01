globalThis.FloristEverCopyrightYear = function getLisbonCopyrightYear(date = new Date(), root = globalThis.document) {
  const year = new Intl.DateTimeFormat('en', {
    timeZone: 'Europe/Lisbon',
    year: 'numeric'
  }).format(date);

  if (root) {
    for (const element of root.querySelectorAll('[data-copyright-year]')) {
      element.textContent = year;
    }
  }

  return year;
};

if (globalThis.document) {
  globalThis.FloristEverCopyrightYear();
}

// The map server disallows form submissions, including same-origin GET forms.
document.addEventListener('submit', event => {
  const form = event.target;
  if (form.id !== 'rtd-search-form') return;
  event.preventDefault();
  const results = new URL('search.html', window.location.href);
  results.search = new URLSearchParams(new FormData(form)).toString();
  window.location.assign(results);
});

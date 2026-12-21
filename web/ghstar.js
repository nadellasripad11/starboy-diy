// "star on github" button: fills in the live star count. The count comes from
// GitHub's public API once per visit (cached for the session); if that fails
// the button still works, it just shows no number.
(function () {
  const btns = document.querySelectorAll('.gh-star');
  if (!btns.length) return;
  const show = n => btns.forEach(b => {
    const el = b.querySelector('.n');
    if (el && n != null) { el.textContent = n; el.hidden = false; }
  });
  let cached = null;
  try { cached = sessionStorage.getItem('starboy-stars'); } catch (e) { /* storage blocked */ }
  if (cached) return show(cached);
  fetch('https://api.github.com/repos/nadellasripad11/starboy-diy')
    .then(r => r.ok ? r.json() : null)
    .then(d => {
      if (!d || typeof d.stargazers_count !== 'number') return;
      const n = String(d.stargazers_count);
      try { sessionStorage.setItem('starboy-stars', n); } catch (e) { /* ignore */ }
      show(n);
    })
    .catch(() => {});
})();

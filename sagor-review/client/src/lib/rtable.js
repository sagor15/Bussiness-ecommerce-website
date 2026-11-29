// Responsive tables: on phones (see .rtable in index.css) each row becomes a card.
// Cells get a data-label copied from their column header so the card still reads clearly.
export function labelTables(root = document) {
  root.querySelectorAll('table.rtable').forEach((table) => {
    const heads = [...table.querySelectorAll('thead th')].map((h) => h.textContent.trim());
    table.querySelectorAll('tbody tr').forEach((row) => {
      [...row.children].forEach((cell, i) => { if (heads[i] && cell.dataset.label !== heads[i]) cell.dataset.label = heads[i]; });
    });
  });
}
export function watchTables() {
  let queued = false;
  const run = () => { queued = false; labelTables(); };
  const observer = new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(run); } });
  observer.observe(document.body, { childList: true, subtree: true });
  run();
  return () => observer.disconnect();
}

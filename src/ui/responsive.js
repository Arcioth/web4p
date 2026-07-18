export function applyResponsive(root = document.body) {
  const fineHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  const apply = () => {
    root.classList.toggle('mouse', fineHover.matches);
    root.classList.toggle('touch', !fineHover.matches);
  };
  apply();
  fineHover.addEventListener?.('change', apply);
  return () => fineHover.removeEventListener?.('change', apply);
}

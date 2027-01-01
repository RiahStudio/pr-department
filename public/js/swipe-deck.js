// Smooth horizontal carousel swipe for browsing layouts (like Instagram Story filters / Spotify Wrapped).
// Dragging left advances to the next layout; dragging right goes back to the previous layout.

export function attachSwipeDrag(cardEl, { onSwipe, threshold = 72 } = {}) {
  let startX = 0;
  let startY = 0;
  let dx = 0;
  let dragging = false;
  let lockedAxis = null;

  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    startX = e.clientX;
    startY = e.clientY;
    dx = 0;
    dragging = true;
    lockedAxis = null;
    cardEl.setPointerCapture?.(e.pointerId);
    cardEl.classList.add('hr-card--dragging');
  }

  function onPointerMove(e) {
    if (!dragging) return;
    const rawX = e.clientX - startX;
    const rawY = e.clientY - startY;

    if (!lockedAxis && (Math.abs(rawX) > 8 || Math.abs(rawY) > 8)) {
      lockedAxis = Math.abs(rawX) >= Math.abs(rawY) ? 'x' : 'y';
    }
    if (lockedAxis !== 'x') return;

    dx = rawX;
    const rot = Math.max(-6, Math.min(6, dx * 0.025));
    const fade = Math.max(0.72, 1 - Math.abs(dx) / 560);
    cardEl.style.transform = `translate3d(${dx}px, 0, 0) rotate(${rot}deg)`;
    cardEl.style.opacity = String(fade);
  }

  function finish() {
    if (!dragging) return;
    dragging = false;
    cardEl.classList.remove('hr-card--dragging');

    if (lockedAxis === 'x' && Math.abs(dx) >= threshold) {
      const dir = dx < 0 ? 'next' : 'prev';
      cardEl.classList.add(dir === 'next' ? 'hr-card--exit-left' : 'hr-card--exit-right');
      onSwipe?.(dir);
    } else {
      cardEl.style.transform = '';
      cardEl.style.opacity = '';
    }
  }

  cardEl.addEventListener('pointerdown', onPointerDown);
  cardEl.addEventListener('pointermove', onPointerMove);
  cardEl.addEventListener('pointerup', finish);
  cardEl.addEventListener('pointercancel', finish);

  return () => {
    cardEl.removeEventListener('pointerdown', onPointerDown);
    cardEl.removeEventListener('pointermove', onPointerMove);
    cardEl.removeEventListener('pointerup', finish);
    cardEl.removeEventListener('pointercancel', finish);
  };
}

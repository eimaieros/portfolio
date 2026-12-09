// A drawn pointer for recordings: headless screenshots have no cursor.
// mode 'arrow' for desktop, 'touch' for phone screens (a fingertip dot that
// presses on mousedown).
(() => {
  const mode = window.__cursorMode || 'arrow';
  const make = () => {
    if (document.getElementById('__rec-cursor') || !document.body) return;
    const el = document.createElement('div');
    el.id = '__rec-cursor';
    el.setAttribute('aria-hidden', 'true');
    const arrow = '<svg width="26" height="30" viewBox="0 0 26 30" style="display:block;filter:drop-shadow(0 2px 4px rgba(0,0,0,.35))"><path d="M3 2 L3 24 L8.6 18.6 L12.4 27.4 L16.2 25.8 L12.5 17.2 L20.4 17.2 Z" fill="#111" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>';
    const touch = '<div style="width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:rgba(20,20,20,.18);border:2px solid rgba(255,255,255,.85);box-shadow:0 2px 10px rgba(0,0,0,.25);transition:transform .12s ease-out"></div>';
    el.innerHTML = mode === 'touch' ? touch : arrow;
    el.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;will-change:transform;transform:translate(-80px,-80px);opacity:' + (mode === 'touch' ? '0' : '1');
    document.documentElement.appendChild(el);
    const dot = el.firstElementChild;
    addEventListener('mousemove', (e) => { el.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; }, { capture: true, passive: true });
    addEventListener('mousedown', () => { if (mode === 'touch') { el.style.opacity = '1'; dot.style.transform = 'scale(.82)'; } else dot.style.transform = 'scale(.9)'; }, { capture: true, passive: true });
    addEventListener('mouseup', () => { dot.style.transform = ''; if (mode === 'touch') el.style.opacity = window.__touchShow ? '1' : '0'; }, { capture: true, passive: true });
    window.__cursorShow = (on) => { el.style.opacity = on ? '1' : '0'; window.__touchShow = on; };
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', make); else make();
})();

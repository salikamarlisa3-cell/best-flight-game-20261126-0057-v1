// Touch overlay for the GitHub Pages demo build: hold-to-press buttons that
// feed the game's existing keyboard input (window keydown/keyup by code).
(function () {
  if (!('ontouchstart' in window || navigator.maxTouchPoints > 0)) return;
  document.body.classList.add('has-touch');

  function key(code, down) {
    window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code: code, bubbles: true }));
  }

  function makeButton(label, code, className) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'touch-btn ' + (className || '');
    b.textContent = label;
    b.setAttribute('aria-label', code);
    var pressed = false;
    function on(e) { e.preventDefault(); if (!pressed) { pressed = true; b.classList.add('on'); key(code, true); } }
    function off(e) { if (e) e.preventDefault(); if (pressed) { pressed = false; b.classList.remove('on'); key(code, false); } }
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off);
    b.addEventListener('pointercancel', off);
    b.addEventListener('pointerleave', off);
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    return b;
  }

  var left = document.createElement('div');
  left.className = 'touch-cluster left';
  left.appendChild(makeButton('▲', 'ArrowUp'));
  var midRow = document.createElement('div');
  midRow.className = 'touch-row';
  midRow.appendChild(makeButton('◀', 'ArrowLeft'));
  midRow.appendChild(makeButton('▼', 'ArrowDown'));
  midRow.appendChild(makeButton('▶', 'ArrowRight'));
  left.appendChild(midRow);

  var right = document.createElement('div');
  right.className = 'touch-cluster right';
  right.appendChild(makeButton('GAS +', 'KeyW', 'wide'));
  right.appendChild(makeButton('GAS −', 'KeyS', 'wide'));
  right.appendChild(makeButton('REM', 'KeyB', 'wide small'));

  document.body.appendChild(left);
  document.body.appendChild(right);
})();

// input.js — keyboard and mouse for Neon Harbor Pinball.
// Flippers: Z / Left arrow (left), X / Right arrow or / (right). The mouse
// plays too: clicking the left or right half of the table fires that flipper,
// and dragging the plunger handle pulls the spring. Space holds the plunger
// and releases it; P pauses, R restarts, M mutes, Enter starts.

export function makeInput(handlers) {
  const state = {
    leftFlipper: false,
    rightFlipper: false,
    plungerHeld: false,
    plungerDrag: false,
    // Where a mouse press began, so a drag on the plunger is measured.
    dragStartY: 0,
  };

  function pressLeft(down) {
    if (state.leftFlipper === down) return;
    state.leftFlipper = down;
    handlers.onFlipper('left', down);
  }

  function pressRight(down) {
    if (state.rightFlipper === down) return;
    state.rightFlipper = down;
    handlers.onFlipper('right', down);
  }

  function onKeyDown(e) {
    if (e.repeat) {
      if (e.code === 'Space') e.preventDefault();
      return;
    }
    switch (e.code) {
      case 'KeyZ':
      case 'ArrowLeft':
        pressLeft(true);
        e.preventDefault();
        break;
      case 'KeyX':
      case 'Slash':
      case 'ArrowRight':
        pressRight(true);
        e.preventDefault();
        break;
      case 'Space':
      case 'ArrowDown':
        state.plungerHeld = true;
        handlers.onPlungerHold(true);
        e.preventDefault();
        break;
      case 'KeyP':
        handlers.onPause();
        break;
      case 'KeyR':
        handlers.onRestart();
        break;
      case 'KeyM':
        handlers.onMute();
        break;
      case 'Enter':
        handlers.onStart();
        break;
      default:
        break;
    }
  }

  function onKeyUp(e) {
    switch (e.code) {
      case 'KeyZ':
      case 'ArrowLeft':
        pressLeft(false);
        break;
      case 'KeyX':
      case 'Slash':
      case 'ArrowRight':
        pressRight(false);
        break;
      case 'Space':
      case 'ArrowDown':
        state.plungerHeld = false;
        handlers.onPlungerHold(false);
        break;
      default:
        break;
    }
  }

  // Mouse position in canvas coordinates, honoring the canvas's scale.
  function canvasPos(canvas, e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onPointerDown(e) {
    const canvas = e.currentTarget;
    const pos = canvasPos(canvas, e);
    handlers.onPointer();
    // The plunger handle lives at the lane's foot: dragging it pulls the
    // spring, exactly like holding Space.
    if (pos.x > 560 && pos.y > 800) {
      state.plungerDrag = true;
      state.dragStartY = pos.y;
      handlers.onPlungerHold(true);
      return;
    }
    // Anywhere else on the table, the click's half picks the flipper.
    if (pos.x < canvas.width / 2) pressLeft(true);
    else pressRight(true);
  }

  function onPointerMove(e) {
    if (!state.plungerDrag) return;
    const canvas = e.currentTarget;
    const pos = canvasPos(canvas, e);
    handlers.onPlungerDrag(Math.max(0, pos.y - state.dragStartY));
  }

  function onPointerUp(e) {
    if (state.plungerDrag) {
      state.plungerDrag = false;
      handlers.onPlungerHold(false);
      return;
    }
    pressLeft(false);
    pressRight(false);
  }

  function attach(canvas) {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  return { state, attach };
}

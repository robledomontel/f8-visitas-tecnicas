export function bindSignaturePad(section, savedSignature, onChange, canDraw) {
  const canvas = section.querySelector('canvas');
  const stored = section.querySelector('img');
  const context = canvas.getContext('2d');
  const clear = section.querySelector('button');
  if (!context) {
    canvas.hidden = true;
    clear.disabled = true;
    return;
  }
  context.lineWidth = 4;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.strokeStyle = '#152235';
  stored.hidden = !savedSignature;
  if (savedSignature) stored.src = savedSignature;
  let pointer = null;
  let previous;

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return [(event.clientX - rect.left) * canvas.width / rect.width,
      (event.clientY - rect.top) * canvas.height / rect.height];
  }

  canvas.onpointerdown = event => {
    if (!canDraw() || pointer !== null || event.button !== 0) return;
    pointer = event.pointerId;
    canvas.setPointerCapture(pointer);
    if (!stored.hidden) {
      if (stored.complete && stored.naturalWidth) {
        context.drawImage(stored, 0, 0, canvas.width, canvas.height);
      }
      stored.hidden = true;
    }
    previous = point(event);
    const [x, y] = previous;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + 0.1, y);
    context.stroke();
  };

  canvas.onpointermove = event => {
    if (event.pointerId !== pointer) return;
    const next = point(event);
    context.beginPath();
    context.moveTo(...previous);
    context.lineTo(...next);
    context.stroke();
    previous = next;
  };

  function finish(event) {
    if (event.pointerId !== pointer) return;
    pointer = null;
    onChange(canvas.toDataURL('image/png'));
  }

  canvas.onpointerup = finish;
  canvas.onpointercancel = finish;
  canvas.onlostpointercapture = finish;
  clear.onclick = () => {
    pointer = null;
    stored.hidden = true;
    context.clearRect(0, 0, canvas.width, canvas.height);
    onChange(null);
  };
}

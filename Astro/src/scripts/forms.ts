/**
 * Form handling for every `.w-form` block (newsletter + contact).
 *
 * The template's forms show a success (`.w-form-done`) or error (`.w-form-fail`) panel after
 * submitting. This keeps that behaviour without any hosted form service:
 *  - form with an `action` URL: posts the fields there (FormData, Accept: application/json),
 *    then shows the success or error panel depending on the response;
 *  - form without `action`: shows the success panel (demo mode).
 *
 * The listener runs in the capture phase so the interaction runtime's own form handler never fires.
 */
function setState(block: Element, form: HTMLFormElement, state: 'done' | 'fail') {
  const done = block.querySelector<HTMLElement>('.w-form-done');
  const fail = block.querySelector<HTMLElement>('.w-form-fail');
  if (state === 'done') {
    form.style.display = 'none';
    if (done) done.style.display = 'block';
    if (fail) fail.style.display = 'none';
  } else if (fail) {
    fail.style.display = 'block';
  }
}

document.addEventListener(
  'submit',
  async (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    const block = form.closest('.w-form');
    if (!block) return;
    event.preventDefault();
    event.stopImmediatePropagation();

    const action = form.getAttribute('action');
    if (!action) {
      setState(block, form, 'done');
      return;
    }

    const submit = form.querySelector<HTMLInputElement>('input[type="submit"]');
    const label = submit?.value;
    if (submit?.dataset.wait) submit.value = submit.dataset.wait;
    try {
      const response = await fetch(action, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' },
      });
      setState(block, form, response.ok ? 'done' : 'fail');
    } catch {
      setState(block, form, 'fail');
    } finally {
      if (submit && label) submit.value = label;
    }
  },
  true,
);

export function bindKemOperation(
  select: HTMLSelectElement,
  output: HTMLElement,
  status: HTMLElement,
  buttons: HTMLButtonElement[],
) {
  let running = false;
  let revision = 0;

  select.addEventListener('change', () => {
    revision++;
    output.replaceChildren();
    status.textContent = 'Parameters changed. Start a new run.';
  });

  return async (
    progress: string,
    work: (isCurrent: () => boolean) => Promise<string>,
  ): Promise<void> => {
    if (running) return;
    running = true;
    const startedAt = revision;
    const isCurrent = () => revision === startedAt;
    for (const button of buttons) button.setAttribute('aria-disabled', 'true');
    status.textContent = progress;

    try {
      const summary = await work(isCurrent);
      if (isCurrent()) status.textContent = summary;
    } catch {
      if (isCurrent()) {
        output.textContent = 'The operation could not finish. Try again.';
        status.textContent = output.textContent;
      }
    } finally {
      for (const button of buttons) button.removeAttribute('aria-disabled');
      running = false;
    }
  };
}

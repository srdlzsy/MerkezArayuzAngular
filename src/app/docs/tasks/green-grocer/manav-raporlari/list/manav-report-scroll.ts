export function toggleReportAccordion(event: MouseEvent, trigger: HTMLElement): void {
  if (event.target instanceof Element && event.target.closest('button, a, input, select, textarea')) return;
  const card = trigger.closest('details');
  if (!card) return;
  event.preventDefault();
  preserveReportHeadingPosition(trigger, () => { card.open = !card.open; });
}

export function preserveReportHeadingPosition(trigger: HTMLElement, updateReport: () => void): void {
  const top = trigger.getBoundingClientRect().top;
  const view = trigger.ownerDocument.defaultView;
  let scrollTarget: HTMLElement | Window | null = view;

  for (let parent = trigger.parentElement; view && parent; parent = parent.parentElement) {
    if (
      parent !== trigger.ownerDocument.scrollingElement &&
      parent.scrollHeight > parent.clientHeight &&
      /^(auto|scroll)$/.test(view.getComputedStyle(parent).overflowY)
    ) {
      scrollTarget = parent;
      break;
    }
  }

  updateReport();

  // Keep the clicked heading in place when expanding or collapsing report content.
  const offset = trigger.getBoundingClientRect().top - top;
  if (Math.abs(offset) > 1) {
    scrollTarget?.scrollBy({ top: offset, behavior: 'instant' });
  }
}

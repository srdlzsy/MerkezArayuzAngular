export function preserveProductHeadingPosition(trigger: HTMLElement, updateProduct: () => void): void {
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

  updateProduct();

  // Closing a long detail above this product must not move the clicked heading.
  const offset = trigger.getBoundingClientRect().top - top;
  if (Math.abs(offset) > 1) {
    scrollTarget?.scrollBy({ top: offset, behavior: 'instant' });
  }
}

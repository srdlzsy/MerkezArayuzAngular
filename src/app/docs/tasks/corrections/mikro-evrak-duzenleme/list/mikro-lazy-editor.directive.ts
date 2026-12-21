import { Directive, ElementRef, effect, inject, input, signal } from '@angular/core';

@Directive({
  selector: 'details[appMikroLazyEditor]', standalone: true, exportAs: 'mikroLazyEditor',
  host: { '[open]': 'open()', '(toggle)': 'syncOpen()' }
})
export class MikroLazyEditorDirective {
  readonly expanded = input(false);
  readonly open = signal(false);
  private readonly element = inject<ElementRef<HTMLDetailsElement>>(ElementRef);

  constructor() {
    effect(() => this.open.set(this.expanded()));
  }

  protected syncOpen(): void {
    this.open.set(this.element.nativeElement.open);
  }
}

import { Component, input } from '@angular/core';

@Component({
  selector: 'app-section-header',
  template: `
    <div class="border-b border-base-content/10 pb-4">
      @if (level() === 'page') {
      <h1 [id]="headingId()" class="text-3xl font-semibold tracking-tight">{{ title() }}</h1>
    } @else {
      <h2 [id]="headingId()" class="text-lg font-semibold">{{ title() }}</h2>
    }
      <p class="mt-1 text-sm text-base-content/60">{{ description() }}</p>
    </div>
  `,
})
export class SectionHeader {
  readonly level = input<'page' | 'section'>('section');
  readonly headingId = input.required<string>();
  readonly title = input.required<string>();
  readonly description = input.required<string>();
}

import { Directive } from '@angular/core';

@Directive({
  selector: 'input[type=checkbox][appCheckbox]',
  host: {
    class: 'size-4 shrink-0 cursor-pointer accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50',
  },
})
export class Checkbox {}

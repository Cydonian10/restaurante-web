import { TestBed } from '@angular/core/testing';
import { Select } from './select';

describe('Select', () => {
  it('vincula etiqueta, valor, deshabilitación y error accesible', async () => {
    const fixture = TestBed.createComponent(Select);
    fixture.componentRef.setInput('label', 'Campo');
    fixture.componentRef.setInput('inputId', 'campo');
    fixture.componentRef.setInput('options', [{ value: 'uno', label: 'Uno' }]);
    await fixture.whenStable();
    const control = fixture.nativeElement.querySelector('select') as HTMLInputElement;
    expect(fixture.nativeElement.querySelector('label').htmlFor).toBe('campo');
    control.value = 'uno';
    control.dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.value()).toBe('uno');
    fixture.componentRef.setInput('disabled', true);
    fixture.componentRef.setInput('error', 'Error de campo');
    await fixture.whenStable();
    expect(control.disabled).toBe(true);
    expect(control.getAttribute('aria-invalid')).toBe('true');
    expect(control.getAttribute('aria-describedby')).toBe('campo-error');
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'Error de campo',
    );
  });
});

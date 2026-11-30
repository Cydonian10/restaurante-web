import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { PasswordDialog } from './password-dialog';

describe('PasswordDialog', () => {
  it('valida la contraseña antes de emitirla', () => {
    TestBed.configureTestingModule({ imports: [PasswordDialog] });
    const fixture = TestBed.createComponent(PasswordDialog);
    fixture.componentRef.setInput('email', 'ana@example.com');
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value: vi.fn(),
    });
    fixture.detectChanges();
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    input.value = 'corta';
    input.dispatchEvent(new Event('input'));
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
    expect(saved).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('entre 8 y 128 caracteres');
    input.value = 'contraseña-segura';
    input.dispatchEvent(new Event('input'));
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(saved).toHaveBeenCalledWith('contraseña-segura');
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  });
});

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { VistaTicket } from './vista-ticket';

describe('VistaTicket', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value() {} });
    TestBed.configureTestingModule({ imports: [VistaTicket], providers: [provideHttpClient(), provideHttpClientTesting()] });
  });
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    vi.restoreAllMocks();
    delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>).showModal;
  });

  it('allows retrying a failed PDF load without repeating the payment', async () => {
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:ticket');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const fixture = TestBed.createComponent(VistaTicket);
    fixture.componentRef.setInput('paymentId', 'p1');
    await fixture.whenStable();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne((r) => r.url.endsWith('/payments/p1/ticket') && r.method === 'GET').flush(new Blob(['error']), { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('El pago ya fue registrado');
    const retry = [...fixture.nativeElement.querySelectorAll('button')].find((button: any) => button.textContent.trim() === 'Reintentar') as HTMLButtonElement;
    retry.click();
    await fixture.whenStable();
    http.expectOne((r) => r.url.endsWith('/payments/p1/ticket') && r.method === 'GET').flush(new Blob(['pdf'], { type: 'application/pdf' }));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('iframe')).not.toBeNull();
    http.expectNone((r) => r.method === 'POST');
    expect(create).toHaveBeenCalledOnce();
    fixture.destroy();
    expect(revoke).toHaveBeenCalledWith('blob:ticket');
  });
});

import { CdkDrag } from '@angular/cdk/drag-drop';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { vi } from 'vitest';
import { UnidadCocina } from '../../interfaces/unidad-cocina';
import { CocinaService } from '../../services/cocina.service';
import { CocinaPage } from './cocina.page';

describe('tablero de cocina', () => {
  it('permite preparar hasta listo y conserva las entregadas sin acciones de movimiento', async () => {
    const unidades: UnidadCocina[] = ['PENDING', 'IN_PREPARATION', 'READY', 'DELIVERED'].map(
      (status, indice) => ({
        id: `i${indice}`, orderId: 'o1', productId: 'p1', productName: `Plato ${indice}`,
        unitPrice: '20.00', status: status as UnidadCocina['status'],
        deliveredAt: status === 'DELIVERED' ? '2026-11-30T12:00:00Z' : null,
        cancellationReason: null, cancelledAt: null, cancelledByUserId: null,
        createdAt: '2026-11-30T11:00:00Z', updatedAt: '2026-11-30T12:00:00Z',
        productType: 'PLATO_FONDO', tableNumber: 1, zoneName: 'Salón', customerDisplayName: 'Ana',
      }),
    );
    const cocina = {
      unidades: signal(unidades), conexion: signal('conectado'), error: signal(false),
      cargando: signal(false), iniciar: vi.fn(), actualizar: vi.fn(),
      avanzar: vi.fn().mockResolvedValue(undefined),
    };
    TestBed.configureTestingModule({ imports: [CocinaPage] });
    TestBed.overrideComponent(CocinaPage, { set: { providers: [{ provide: CocinaService, useValue: cocina }] } });
    const fixture = TestBed.createComponent(CocinaPage);
    await fixture.whenStable();

    const tarjetas = fixture.debugElement.queryAll(By.directive(CdkDrag));
    expect(tarjetas).toHaveLength(4);
    expect(tarjetas.map((tarjeta) => tarjeta.injector.get(CdkDrag).disabled)).toEqual([false, false, true, true]);
    expect(tarjetas[0].nativeElement.querySelector('button').textContent).toContain('En preparación');
    expect(tarjetas[1].nativeElement.querySelector('button').textContent).toContain('Listo para servir');
    for (const tarjeta of tarjetas.slice(2)) {
      expect(tarjeta.nativeElement.querySelector('button')).toBeNull();
      expect(tarjeta.nativeElement.querySelector('.agarre')).toBeNull();
    }
    expect(tarjetas[3].nativeElement.textContent).toContain('Plato 3');

    tarjetas[0].nativeElement.querySelector('button').click();
    await fixture.whenStable();
    expect(cocina.avanzar).toHaveBeenCalledWith(unidades[0], 'IN_PREPARATION');
    tarjetas[1].nativeElement.querySelector('button').click();
    await fixture.whenStable();
    expect(cocina.avanzar).toHaveBeenCalledWith(unidades[1], 'READY');
    expect(cocina.avanzar).toHaveBeenCalledTimes(2);
  });
});

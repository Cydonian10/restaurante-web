import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../auth/services/auth.service';
import { CocinaPage } from '../cocina/cocina.page';

export function puedeConsultarCocina(role: string | undefined): boolean {
  return role === 'ADMIN' || role === 'COCINA';
}

@Component({
  selector: 'app-cocina-access',
  imports: [RouterLink, CocinaPage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cocina-access.page.html',
})
export class CocinaAccessPage {
  protected readonly auth = inject(AuthService);
  protected readonly puedeConsultarCocina = puedeConsultarCocina;
}

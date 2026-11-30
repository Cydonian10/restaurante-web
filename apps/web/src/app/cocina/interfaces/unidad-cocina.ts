import { UnidadPedido } from '../../mesas-zonas/interfaces/pedidos-mesa';

/** Una unidad de una atención abierta devuelta por la cola de cocina. */
export interface UnidadCocina extends UnidadPedido {
  tableNumber: number;
  zoneName: string;
  customerDisplayName: string;
}

export interface DashboardSummaryDto {
  tables: { free: number; occupied: number };
  activeProducts: number;
  orders: { pending: number; deliveredToday: number };
  salesCollectedToday: string;
}

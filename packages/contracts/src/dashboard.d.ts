export type DashboardProductPeriod = "WEEK" | "MONTH" | "YEAR";

export interface DashboardSummaryDto {
  tables: { free: number; occupied: number };
  activeProducts: number;
  orders: { pending: number; deliveredToday: number };
  salesCollectedToday: string;
}

export interface DashboardTopProductDto {
  productId: string;
  productName: string;
  deliveredUnits: number;
}

export interface DashboardTopProductsDto {
  period: DashboardProductPeriod;
  startDate: string;
  endDate: string;
  items: DashboardTopProductDto[];
}

export interface DiningTableDto {
  id: string;
  zoneId: string;
  number: number;
  capacity: number;
  positionX: number;
  positionY: number;
  active: boolean;
  outOfService: boolean;
  status: "AVAILABLE" | "OCCUPIED" | "OUT_OF_SERVICE";
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface ZoneResponseDto {
  id: string;
  name: string;
  active: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
  tables: DiningTableDto[];
}

export interface CreateZoneDto {
  name: string;
}
export interface CreateTableDto {
  zoneId: string;
  number: number;
  capacity: number;
}
export interface UpdateTableDto {
  number?: number;
  capacity?: number;
  outOfService?: boolean;
  positionX?: number;
  positionY?: number;
}

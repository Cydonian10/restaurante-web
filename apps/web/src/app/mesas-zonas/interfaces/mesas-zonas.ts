import type {
  DiningTableDto,
  CreateTableDto,
  CreateZoneDto,
  UpdateTableDto,
  ZoneResponseDto,
} from '@restaurante/contracts';

export type Mesa = Omit<DiningTableDto, 'createdAt' | 'updatedAt'> & {
  createdAt: string;
  updatedAt: string;
};

export type Zona = Omit<ZoneResponseDto, 'createdAt' | 'updatedAt' | 'tables'> & {
  createdAt: string;
  updatedAt: string;
  tables: Mesa[];
};

export type DatosZona = CreateZoneDto;
export type DatosMesa = CreateTableDto;
export type CambiosMesa = UpdateTableDto;

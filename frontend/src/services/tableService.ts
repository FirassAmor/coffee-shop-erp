import api from './api';
import type { Table, TableStatus } from '@/types';

// API response types
interface TableResponse {
  table: Table;
}

interface TablesResponse {
  tables: Table[];
  total: number;
}

// Request types
interface CreateTableRequest {
  restaurantId: string;
  tableNumber: number;
  name?: string;
  capacity: number;
  section?: string;
  notes?: string;
}

interface UpdateTableRequest {
  tableNumber?: number;
  name?: string;
  capacity?: number;
  section?: string;
  notes?: string;
}

interface TableFilter {
  restaurantId: string;
  status?: TableStatus;
  limit?: number;
  offset?: number;
}

// Table service methods
export const tableService = {
  // List tables for a restaurant
  async list(filter: TableFilter): Promise<TablesResponse> {
    const params = new URLSearchParams();
    params.append('restaurant_id', filter.restaurantId);
    if (filter.status) params.append('status', filter.status);
    if (filter.limit) params.append('limit', filter.limit.toString());
    if (filter.offset) params.append('offset', filter.offset.toString());

    const response = await api.get<TablesResponse>(`/tables?${params.toString()}`);
    return response.data;
  },

  // Get a single table
  async get(id: string): Promise<TableResponse> {
    const response = await api.get<TableResponse>(`/tables/${id}`);
    return response.data;
  },

  // Create a new table
  async create(data: CreateTableRequest): Promise<TableResponse> {
    const response = await api.post<TableResponse>('/tables', data);
    return response.data;
  },

  // Update a table
  async update(id: string, data: UpdateTableRequest): Promise<TableResponse> {
    const response = await api.put<TableResponse>(`/tables/${id}`, data);
    return response.data;
  },

  // Delete a table
  async delete(id: string): Promise<void> {
    await api.delete(`/tables/${id}`);
  },

  // Update table status
  async updateStatus(id: string, status: TableStatus): Promise<TableResponse> {
    const response = await api.patch<TableResponse>(`/tables/${id}/status`, { status });
    return response.data;
  },

  // Start a table session
  async startSession(id: string): Promise<TableResponse> {
    const response = await api.post<TableResponse>(`/tables/${id}/session`);
    return response.data;
  },

  // End a table session
  async endSession(id: string): Promise<TableResponse> {
    const response = await api.delete<TableResponse>(`/tables/${id}/session`);
    return response.data;
  },

  // Get table by QR code (public endpoint)
  async getByQRCode(code: string): Promise<TableResponse> {
    const response = await api.get<TableResponse>(`/tables/qr/${code}`);
    return response.data;
  },

  // Generate QR code data URL (client-side)
  generateQRCodeDataURL(tableId: string, restaurantSlug: string): string {
    // This would use a QR code library like 'qrcode' to generate
    // For now, return a placeholder - the actual implementation would need a QR library
    const url = `${window.location.origin}/menu/${restaurantSlug}?table=${tableId}`;
    return url;
  },
};

export default tableService;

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

  // Download QR code PNG for a single table
  async downloadQRCode(tableId: string, size?: number): Promise<void> {
    const params = new URLSearchParams();
    if (size) params.append('size', size.toString());

    const response = await api.get(`/tables/${tableId}/qrcode?${params.toString()}`, {
      responseType: 'blob',
    });

    // Create download link
    const blob = new Blob([response.data], { type: 'image/png' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;

    // Extract filename from Content-Disposition header if available
    const contentDisposition = response.headers['content-disposition'];
    let filename = 'qrcode.png';
    if (contentDisposition) {
      const match = contentDisposition.match(/filename=([^;]+)/);
      if (match) {
        filename = match[1].trim();
      }
    }

    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  // Download all QR codes as ZIP for a restaurant
  async downloadAllQRCodes(restaurantId: string, size?: number): Promise<void> {
    const params = new URLSearchParams();
    if (size) params.append('size', size.toString());

    const response = await api.get(`/restaurants/${restaurantId}/qrcodes?${params.toString()}`, {
      responseType: 'blob',
    });

    // Create download link
    const blob = new Blob([response.data], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;

    // Extract filename from Content-Disposition header if available
    const contentDisposition = response.headers['content-disposition'];
    let filename = 'qr-codes.zip';
    if (contentDisposition) {
      const match = contentDisposition.match(/filename=([^;]+)/);
      if (match) {
        filename = match[1].trim();
      }
    }

    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },
};

export default tableService;

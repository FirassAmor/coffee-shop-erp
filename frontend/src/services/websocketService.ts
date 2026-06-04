import type { WebSocketMessage, WebSocketMessageType } from '@/types';

type MessageHandler = (payload: unknown) => void;

class WebSocketService {
  private ws: WebSocket | null = null;
  private listeners = new Map<string, Set<MessageHandler>>();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  private token: string | null = null;
  private _isConnected = false;
  private connectionChangeListeners = new Set<(connected: boolean) => void>();

  get isConnected(): boolean {
    return this._isConnected;
  }

  connect(token: string): void {
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    this.token = token;
    this.reconnectAttempts = 0;
    this.doConnect();
  }

  disconnect(): void {
    this.token = null;
    this.reconnectAttempts = this.maxReconnectAttempts; // Prevent reconnection
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    if (this.ws) {
      this.ws.close(1000, 'client disconnect');
      this.ws = null;
    }
    this.setConnected(false);
  }

  onMessage(type: WebSocketMessageType, handler: MessageHandler): () => void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    this.listeners.get(type)!.add(handler);

    return () => {
      this.listeners.get(type)?.delete(handler);
    };
  }

  onConnectionChange(handler: (connected: boolean) => void): () => void {
    this.connectionChangeListeners.add(handler);
    return () => {
      this.connectionChangeListeners.delete(handler);
    };
  }

  private doConnect(): void {
    if (!this.token) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const configuredWsUrl = String(import.meta.env.VITE_WS_URL || '').trim();
    const configuredApiUrl = String(import.meta.env.VITE_API_URL || '').trim();

    let host = configuredWsUrl;
    if (!host && configuredApiUrl.startsWith('http')) {
      // If API is cross-origin, derive a ws/wss origin from VITE_API_URL.
      host = configuredApiUrl
        .replace(/^http:/, 'ws:')
        .replace(/^https:/, 'wss:')
        .replace(/\/api\/v1\/?$/, '')
        .replace(/\/$/, '');
    }

    if (!host) {
      host = `${protocol}//${window.location.host}`;
    }

    const url = `${host}/ws?token=${encodeURIComponent(this.token)}`;

    this.ws = new WebSocket(url);

    this.ws.onopen = () => {
      this.reconnectAttempts = 0;
      this.setConnected(true);
    };

    this.ws.onmessage = (event) => {
      // The server may batch multiple JSON messages in one frame (newline-delimited).
      // Split and process each line independently so batched frames don't get dropped.
      const lines = (event.data as string).split('\n');
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) {
          continue;
        }
        try {
          const msg = JSON.parse(trimmed) as WebSocketMessage;
          const handlers = this.listeners.get(msg.type);
          if (handlers) {
            handlers.forEach((handler) => {
              try {
                handler(typeof msg.payload === 'string' ? JSON.parse(msg.payload) : msg.payload);
              } catch {
                // Ignore handler errors
              }
            });
          }
        } catch {
          // Ignore parse errors
        }
      }
    };

    this.ws.onclose = (event) => {
      this.setConnected(false);
      // Only reconnect if we didn't close intentionally
      if (event.code !== 1000 && this.reconnectAttempts < this.maxReconnectAttempts && this.token) {
        this.scheduleReconnect();
      }
    };

    this.ws.onerror = () => {
      // Error will trigger onclose
    };
  }

  private scheduleReconnect(): void {
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
    this.reconnectAttempts++;
    this.reconnectTimeout = setTimeout(() => {
      this.doConnect();
    }, delay);
  }

  private setConnected(connected: boolean): void {
    this._isConnected = connected;
    this.connectionChangeListeners.forEach((handler) => {
      handler(connected);
    });
  }
}

export const websocketService = new WebSocketService();

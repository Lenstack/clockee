/**
 * SSE (Server-Sent Events) Service
 * 
 * Phase 8: Real-time event streaming service
 * Provides SSE connection management for real-time updates
 * 
 * TODO: Implement proper reconnection logic
 * TODO: Add event typing and validation
 * TODO: Connect to real SSE endpoint
 */

export interface SSEOptions {
  /** URL for SSE stream */
  url: string;
  /** Authentication token */
  token?: string;
  /** Whether to auto-reconnect */
  autoReconnect?: boolean;
  /** Reconnect delay in ms */
  reconnectDelay?: number;
  /** Event handlers */
  onEvent?: (event: MessageEvent) => void;
  onError?: (error: Event) => void;
  onOpen?: () => void;
  onClose?: () => void;
}

export interface SSEConnection {
  /** EventSource instance */
  source: EventSource | null;
  /** Connection status */
  status: "connecting" | "connected" | "closed" | "error";
  /** Close connection */
  close: () => void;
  /** Reconnect */
  reconnect: () => void;
}

const connections = new Map<string, SSEConnection>();

/**
 * Create SSE connection
 * 
 * @param options - SSE configuration
 * @returns Connection control object
 * 
 * TODO: Add retry backoff strategy
 * TODO: Implement heartbeat/ping
 */
export function createSSEConnection(options: SSEOptions): SSEConnection {
  const {
    url,
    token,
    autoReconnect = true,
    reconnectDelay = 5000,
    onEvent,
    onError,
    onOpen,
    onClose,
  } = options;

  let eventSource: EventSource | null = null;
  let status: SSEConnection["status"] = "connecting";
  let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;

  const connect = () => {
    if (typeof window === "undefined") {
      status = "closed";
      return;
    }

    try {
      // Note: EventSource doesn't support custom headers in browser
      // For auth, include token in URL or use cookies
      const connectUrl = token ? `${url}?token=${encodeURIComponent(token)}` : url;
      
      eventSource = new EventSource(connectUrl);
      status = "connecting";

      eventSource.onopen = () => {
        status = "connected";
        onOpen?.();
      };

      eventSource.onmessage = (event) => {
        onEvent?.(event);
      };

      eventSource.onerror = (error) => {
        if (status === "closed") return;
        status = "error";
        onError?.(error);
        
        if (autoReconnect) {
          eventSource?.close();
          reconnectTimeout = setTimeout(() => {
            if (status !== "closed") {
              connect();
            }
          }, reconnectDelay);
        }
      };
    } catch (error) {
      if (status === "closed") return;
      status = "error";
      onError?.(error as Event);
      
      if (autoReconnect) {
        reconnectTimeout = setTimeout(() => {
          if (status !== "closed") {
            connect();
          }
        }, reconnectDelay);
      }
    }
  };

  const close = () => {
    status = "closed";
    if (reconnectTimeout) {
      clearTimeout(reconnectTimeout);
      reconnectTimeout = null;
    }
    if (eventSource) {
      eventSource.close();
      eventSource = null;
      onClose?.();
    }
  };

  const reconnect = () => {
    close();
    connect();
  };

  // Start connection
  connect();

  const connection: SSEConnection = {
    source: eventSource,
    status,
    close,
    reconnect,
  };

  connections.set(url, connection);
  return connection;
}

/**
 * Close SSE connection by URL
 * 
 * @param url - Connection URL
 */
export function closeSSEConnection(url: string): void {
  const connection = connections.get(url);
  if (connection) {
    connection.close();
    connections.delete(url);
  }
}

/**
 * Close all SSE connections
 */
export function closeAllSSEConnections(): void {
  connections.forEach((connection) => connection.close());
  connections.clear();
}

/**
 * Get connection status by URL
 * 
 * @param url - Connection URL
 * @returns Connection status or undefined
 */
export function getSSEStatus(url: string): SSEConnection["status"] | undefined {
  return connections.get(url)?.status;
}

/**
 * SSE service singleton
 * 
 * TODO: Add connection pooling
 * TODO: Implement event type routing
 */
export const sseService = {
  createSSEConnection,
  closeSSEConnection,
  closeAllSSEConnections,
  getSSEStatus,
};

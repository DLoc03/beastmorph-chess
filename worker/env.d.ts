// Khai báo ambient TỐI THIỂU cho các API Cloudflare Workers/Durable Objects
// mà worker.ts dùng — tránh phụ thuộc @cloudflare/workers-types (wrangler dev
// không typecheck; bản deploy production được bundle bằng esbuild).

// Bổ sung cho WebSocket của lib DOM hai phương thức hibernation của Workers
// (interface merging — bản thân WebSocket lấy từ lib DOM của tsconfig).
interface WebSocket {
  serializeAttachment(value: unknown): void;
  deserializeAttachment(): unknown;
}

// Response 101 của Workers nhận thêm `webSocket` trong init (không có ở lib DOM).
interface ResponseInit {
  webSocket?: WebSocket;
}

declare class WebSocketPair {
  0: WebSocket;
  1: WebSocket;
}

interface DurableObjectId {}

interface DurableObjectStub {
  fetch(input: string, init?: RequestInit): Promise<Response>;
}

interface DurableObjectNamespace {
  idFromName(name: string): DurableObjectId;
  get(id: DurableObjectId): DurableObjectStub;
}

interface DurableObjectStorage {
  get<T = unknown>(key: string): Promise<T | undefined>;
  put<T = unknown>(key: string, value: T): Promise<void>;
}

interface DurableObjectState {
  storage: DurableObjectStorage;
  acceptWebSocket(ws: WebSocket, tags?: string[]): void;
  getWebSockets(tag?: string): WebSocket[];
}

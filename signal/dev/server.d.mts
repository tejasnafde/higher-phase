/** Starts the room server. Port 0 takes any free one. */
export function startServer(port?: number, host?: string): Promise<{ port: number; cut(): void; close(): Promise<void> }>;

import type { NextFunction, Request, Response } from 'express';

/**
 * Live updates for the mobile app (Server-Sent Events). The app keeps one
 * connection open while it is on screen; when an admin saves a remedy, an ad,
 * a tip or a notification, every open app is told at once and reloads that data.
 *
 * Events: `remedies` (data: { category? }) and `home` (ads, tip, notifications).
 * This server runs as a single process, so an in-memory list of connections is enough.
 */
export type LiveEventType = 'remedies' | 'home';

const clients = new Set<Response>();
const MAX_CLIENTS = 5000;
// Comment lines keep the connection alive through nginx and phone networks
const HEARTBEAT_MS = 25_000;

/** GET /api/app/events */
export const liveEvents = (req: Request, res: Response): void => {
  if (clients.size >= MAX_CLIENTS) {
    res.status(503).json({ status: 'error', message: 'Live updates are busy. The app will refresh by itself.' });
    return;
  }
  res.status(200);
  res.set({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    // nginx must pass each event on at once instead of buffering the response
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  // Reconnect after 5 s if the connection drops
  res.write('retry: 5000\n: connected\n\n');
  clients.add(res);

  const heartbeat = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS);
  req.on('close', () => {
    clearInterval(heartbeat);
    clients.delete(res);
  });
};

export const broadcast = (type: LiveEventType, data: Record<string, unknown> = {}): void => {
  const payload = `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
  clients.forEach((res) => {
    try {
      res.write(payload);
    } catch {
      clients.delete(res);
    }
  });
};

/** Route middleware: after a successful change, tell every open app */
export const announce =
  (...types: LiveEventType[]) =>
  (req: Request, res: Response, next: NextFunction): void => {
    res.on('finish', () => {
      if (res.statusCode >= 400) return;
      const category = typeof req.body?.category === 'string' ? req.body.category.toLowerCase().trim() : undefined;
      types.forEach((type) => broadcast(type, type === 'remedies' && category ? { category } : {}));
    });
    next();
  };

/** Open live connections (for tests and health checks) */
export const liveClientCount = () => clients.size;

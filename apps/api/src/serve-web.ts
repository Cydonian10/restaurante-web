import type { INestApplication } from '@nestjs/common';
import { static as serveStatic, type RequestHandler } from 'express';
import { extname, join } from 'node:path';

export function configureWeb(app: INestApplication, webDir: string): void {
  const staticFiles = serveStatic(webDir, { index: false });
  const serveWeb: RequestHandler = (req, res, next) => {
    if (
      /^\/(api|docs|uploads)(\/|$)/.test(req.path) ||
      /^\/docs-(json|yaml)$/.test(req.path)
    ) {
      next();
      return;
    }

    staticFiles(req, res, (error?: unknown) => {
      if (error) {
        next(error);
        return;
      }
      if (
        (req.method === 'GET' || req.method === 'HEAD') &&
        req.accepts('html') &&
        !extname(req.path)
      ) {
        res.sendFile(join(webDir, 'index.html'), (sendError) => {
          if (sendError) next(sendError);
        });
        return;
      }
      next();
    });
  };
  app.use(serveWeb);
}

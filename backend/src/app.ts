import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";

import { env } from "./config/env.js";
import { apiNotFound, errorHandler } from "./middleware/errorHandler.js";
import { apiRouter } from "./routes/index.js";

/**
 * Builds the Express app WITHOUT listening, so tests can call it directly (supertest).
 * Starting the server is server.ts's job.
 */
export function createApp(): Express {
  const app = express();
  // Behind the host's proxy (Railway): trust one hop so secure cookies and client IPs are right.
  if (env.NODE_ENV === "production") app.set("trust proxy", 1);

  app.use(helmet());
  // credentials: true lets the browser send the auth cookie; origin must be explicit (not "*").
  app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
  app.use(cookieParser());
  app.use(express.json({ limit: "1mb" }));

  app.use("/api", apiRouter);
  app.use("/api", apiNotFound);

  // In production one service serves the built frontend too, so the site and /api share an origin.
  const dist = fileURLToPath(new URL("../../frontend/dist", import.meta.url));
  if (env.NODE_ENV === "production" && existsSync(dist)) {
    app.use(express.static(dist));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile("index.html", { root: dist });
    });
  }

  app.use(errorHandler);
  return app;
}

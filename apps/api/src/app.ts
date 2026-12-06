import path from "node:path";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import adminRoutes from "./routes/admin.routes.js";
import authRoutes from "./routes/auth.routes.js";
import kitchenRoutes from "./routes/kitchen.routes.js";
import publicRoutes from "./routes/public.routes.js";
import restaurantRoutes from "./routes/restaurant.routes.js";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );

  const allowedOrigins = env.CORS_ORIGIN.split(",").map((s) => s.trim());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error("CORS origin not allowed"));
      },
      credentials: true,
    }),
  );

  if (env.NODE_ENV !== "test") {
    app.use(pinoHttp({ logger }));
  }

  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true, limit: "2mb" }));
  app.use(cookieParser());

  // Serve locally uploaded menu assets safely
  app.use("/uploads", express.static(path.resolve(env.UPLOAD_DIR)));

  app.get("/health", (_req, res) => {
    res.json({
      success: true,
      data: {
        service: "swaadsetu-api",
        status: "ok",
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use("/api/v1/auth", authRoutes);
  app.use("/api/v1", publicRoutes);
  app.use("/api/v1/restaurants", restaurantRoutes);
  app.use("/api/v1/kitchen", kitchenRoutes);
  app.use("/api/v1/platform-admin", adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

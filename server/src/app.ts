import express from "express";
import helmet from "helmet";
import cors from "cors";
import morgan from "morgan";
import { config } from "./config/env";
import apiRouter from "./routes";
import { notFoundHandler, errorHandler } from "./middleware/error";

/** Builds the Express app. Kept separate from the listener for testability. */
export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1); // correct client IPs behind a proxy (for rate limiting)

  app.use(helmet());
  app.use(
    cors({
      origin: config.clientOrigins,
      credentials: true,
    }),
  );
  // Larger limit tolerates base64 avatar data URLs from the profile page.
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(morgan(config.isProd ? "combined" : "dev"));

  app.use("/api", apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { corsOptions } from "./config/cors.js";
import { apiLimiter } from "./middleware/rateLimiter.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import { metricsMiddleware, renderMetrics } from "./middleware/metrics.js";
import apiRoutes from "./routes/index.js";

const app = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet());
app.use(cors(corsOptions));
app.use(metricsMiddleware);
app.use(cookieParser());
// Compose requests may carry base64 attachments; everything else stays small.
app.use("/api/v1/emails", express.json({ limit: "25mb" }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));

app.get("/metrics", (_req, res) => res.type("text/plain; version=0.0.4").send(renderMetrics()));
app.use("/api/v1", apiLimiter, apiRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;

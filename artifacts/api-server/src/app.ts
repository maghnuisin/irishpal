import express, { type Express, type ErrorRequestHandler } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { isIP } from "node:net";
import path from "node:path";
import { createAiUsageLimits } from "./middlewares/ai-usage";

const app: Express = express();

// Do not trust arbitrary X-Forwarded-For or assume a fixed proxy hop count.
// Operators may opt into verified proxy IPs/CIDRs only (see ABUSE-CONTROLS.md).
const trustedProxies = process.env.TRUSTED_PROXY_CIDRS?.split(",").map((value) => value.trim()).filter(Boolean) ?? [];
for (const proxy of trustedProxies) {
  const [ip, prefix, extra] = proxy.split("/");
  const version = isIP(ip);
  if (!version || extra !== undefined || (prefix !== undefined &&
      (!/^\d+$/.test(prefix) || Number(prefix) < 1 || Number(prefix) > (version === 4 ? 32 : 128)))) {
    throw new Error("TRUSTED_PROXY_CIDRS must contain explicit proxy IPs or non-universal CIDRs");
  }
}
app.set("trust proxy", trustedProxies.length ? trustedProxies : false);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors({ exposedHeaders: ["Retry-After"] }));
// Reject excess attempts before buffering/parsing worksheet images.
app.use("/api", createAiUsageLimits());
app.use(express.json({ limit: "12mb" }));
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

// Outside Replit one process serves both the API and the built web app.
// On Replit this stays unset, because its router serves the static files.
if (process.env.STATIC_DIR) {
  const staticDir = path.resolve(process.env.STATIC_DIR);
  app.use("/assets", express.static(path.join(staticDir, "assets"), { immutable: true, maxAge: "1y" }));
  app.use(express.static(staticDir));
  app.get(/^\/(?!(?:api|assets)(?:\/|$)).*/, (_req, res) => { res.sendFile(path.join(staticDir, "index.html")); });
}

// Express's default parser error handler can log snippets of a rejected body.
// Never pass those errors (or provider error messages) to the default handler.
const safeErrorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (res.headersSent) { res.destroy(); return; }
  const status = error?.type === "entity.too.large" ? 413
    : error?.status === 400 ? 400 : 500;
  req.log.warn({ status }, "Request could not be processed");
  res.status(status).json({ error: status === 413
    ? "This upload is too large. Please choose a smaller photo."
    : status === 400 ? "Please check the homework details and try again."
    : "We could not complete that request just now. Please try again." });
};
app.use(safeErrorHandler);

export default app;

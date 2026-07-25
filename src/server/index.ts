import express from "express";
import path from "path";
import dotenv from "dotenv";
import assetsRouter from "./routes/assets.js";
import jobsRouter from "./routes/jobs.js";
import outputsRouter from "./routes/outputs.js";
import storyboardsRouter from "./routes/storyboards.js";

dotenv.config();

const app = express();
const port = parseInt(process.env.PORT ?? "4000", 10);

app.use(express.json());

// API routes
app.use("/api/assets", assetsRouter);
app.use("/api/jobs", jobsRouter);
app.use("/api/outputs", outputsRouter);
app.use("/api/storyboards", storyboardsRouter);

// Serve local source assets for Remotion preview
app.use("/assets", express.static(path.resolve("assets")));

// Serve user-provided soundtracks
app.use("/audio", express.static(path.resolve("audio")));

// Serve built dashboard in production
app.use(express.static(path.resolve("dist/web")));

// Error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: err.message });
});

app.listen(port, () => {
  console.log(`Content engine server running on http://localhost:${port}`);
});

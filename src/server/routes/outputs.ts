import { Router } from "express";
import path from "path";
import { listFiles } from "../services/storage.js";

const router = Router();

router.get("/", async (_req, res) => {
  try {
    const files = await listFiles("output");
    const outputs = files
      .filter((f) => f.endsWith(".mp4") || f.endsWith(".gif"))
      .map((f) => ({
        path: f,
        filename: path.basename(f),
        url: `/api/outputs/file/${encodeURIComponent(f)}`,
      }));
    res.json(outputs);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/file/*filePath", async (req, res) => {
  try {
    const requestedPath = (req.params as unknown as Record<string, string>).filePath;
    const filePath = path.resolve("assets", requestedPath);

    if (!filePath.startsWith(path.resolve("assets"))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    res.sendFile(filePath);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;

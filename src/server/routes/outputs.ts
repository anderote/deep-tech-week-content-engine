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

router.get("/file/:path(*)", async (req, res) => {
  try {
    const filePath = path.resolve("assets", (req.params as Record<string, string>)["path(*)"]);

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

import { Router } from "express";
import { createRenderJob, getJob, listJobs } from "../services/render-queue.js";
import type { OutputFormat } from "../../remotion/lib/types.js";

const router = Router();

router.post("/", async (req, res) => {
  try {
    const { compositionId, props, format } = req.body as {
      compositionId: string;
      props: Record<string, unknown>;
      format: OutputFormat;
    };

    if (!compositionId || !props || !format) {
      res.status(400).json({ error: "Missing compositionId, props, or format" });
      return;
    }

    const job = createRenderJob(compositionId, props, format);
    res.status(201).json(job);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/", async (_req, res) => {
  try {
    const allJobs = listJobs();
    res.json(allJobs);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const job = getJob(req.params.id);
    if (!job) {
      res.status(404).json({ error: "Job not found" });
      return;
    }
    res.json(job);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;

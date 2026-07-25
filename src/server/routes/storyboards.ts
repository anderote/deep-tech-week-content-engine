import { Router } from "express";
import {
  listStoryboards,
  getStoryboard,
  saveStoryboard,
  deleteStoryboard,
  listAudioFiles,
} from "../services/storyboard-store.js";
import { enqueueGeneration, listGenerationJobs } from "../services/generation-queue.js";
import { createEmptyStoryboard } from "../../shared/storyboard-types.js";
import type { Storyboard } from "../../shared/storyboard-types.js";

const router = Router();

// NOTE: register static paths BEFORE "/:id" so they aren't captured as ids.
router.get("/meta/audio-files", async (_req, res) => {
  try {
    res.json(await listAudioFiles());
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/meta/generation-jobs", (_req, res) => {
  try {
    res.json(listGenerationJobs());
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/", async (_req, res) => {
  try {
    res.json(await listStoryboards());
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/", async (req, res) => {
  try {
    const { name, conferenceId } = req.body as { name?: string; conferenceId?: string };
    if (!name) {
      res.status(400).json({ error: "Missing name" });
      return;
    }
    const sb = createEmptyStoryboard(name, conferenceId ?? "");
    await saveStoryboard(sb);
    res.status(201).json(sb);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const sb = await getStoryboard(req.params.id);
    if (!sb) {
      res.status(404).json({ error: "Storyboard not found" });
      return;
    }
    res.json(sb);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const existing = await getStoryboard(req.params.id);
    if (!existing) {
      res.status(404).json({ error: "Storyboard not found" });
      return;
    }
    const sb = req.body as Storyboard;
    if (sb.id !== req.params.id) {
      res.status(400).json({ error: "Storyboard id mismatch" });
      return;
    }
    // Generated paths are server-owned: they're written by the generation
    // queue after this request may have already been in flight with a
    // stale client copy. If the incoming scene omits a generated path that
    // the stored scene has, preserve the stored value instead of clobbering
    // it with `undefined`.
    const existingScenesById = new Map(existing.scenes.map((s) => [s.id, s]));
    sb.scenes = sb.scenes.map((scene) => {
      const prior = existingScenesById.get(scene.id);
      if (!prior) return scene;
      const merged = { ...scene };
      if (merged.generatedImagePath === undefined && prior.generatedImagePath !== undefined) {
        merged.generatedImagePath = prior.generatedImagePath;
      }
      if (merged.generatedVideoPath === undefined && prior.generatedVideoPath !== undefined) {
        merged.generatedVideoPath = prior.generatedVideoPath;
      }
      return merged;
    });
    await saveStoryboard(sb);
    res.json(sb);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const deleted = await deleteStoryboard(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: "Storyboard not found" });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/:id/scenes/:sceneId/generate-image", async (req, res) => {
  try {
    const sb = await getStoryboard(req.params.id);
    if (!sb || !sb.scenes.some((s) => s.id === req.params.sceneId)) {
      res.status(404).json({ error: "Storyboard or scene not found" });
      return;
    }
    res.status(201).json(enqueueGeneration(req.params.id, req.params.sceneId, "image"));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/:id/scenes/:sceneId/generate-video", async (req, res) => {
  try {
    const sb = await getStoryboard(req.params.id);
    if (!sb || !sb.scenes.some((s) => s.id === req.params.sceneId)) {
      res.status(404).json({ error: "Storyboard or scene not found" });
      return;
    }
    res.status(201).json(enqueueGeneration(req.params.id, req.params.sceneId, "video"));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/:id/generate-all", async (req, res) => {
  try {
    const sb = await getStoryboard(req.params.id);
    if (!sb) {
      res.status(404).json({ error: "Storyboard not found" });
      return;
    }
    const created = sb.scenes
      .filter((s) => !s.generatedImagePath)
      .map((s) => enqueueGeneration(sb.id, s.id, "image"));
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;

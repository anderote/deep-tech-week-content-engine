import { Router } from "express";
import {
  fetchConferences,
  fetchEvents,
  fetchSpeakers,
  fetchEventSpeakers,
  fetchEventPosters,
  fetchEventHoldingSlides,
  fetchPosters,
  fetchPosterStyles,
  fetchArtwork,
  fetchConferenceSponsors,
  syncConferenceAssets,
} from "../services/asset-pipeline.js";

const router = Router();

router.get("/conferences", async (_req, res) => {
  try {
    const conferences = await fetchConferences();
    res.json(conferences);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/conferences/:id/events", async (req, res) => {
  try {
    const events = await fetchEvents(req.params.id);
    res.json(events);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/conferences/:id/speakers", async (req, res) => {
  try {
    const speakers = await fetchSpeakers(req.params.id);
    res.json(speakers);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/conferences/:id/posters", async (req, res) => {
  try {
    const posters = await fetchPosters(req.params.id);
    res.json(posters);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/conferences/:id/sponsors", async (req, res) => {
  try {
    const sponsors = await fetchConferenceSponsors(req.params.id);
    res.json(sponsors);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/conferences/:id/artwork", async (req, res) => {
  try {
    const artwork = await fetchArtwork(req.params.id);
    res.json(artwork);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/events/:id/speakers", async (req, res) => {
  try {
    const speakers = await fetchEventSpeakers(req.params.id);
    res.json(speakers);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/events/:id/posters", async (req, res) => {
  try {
    const posters = await fetchEventPosters(req.params.id);
    res.json(posters);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/events/:id/holding-slides", async (req, res) => {
  try {
    const slides = await fetchEventHoldingSlides(req.params.id);
    res.json(slides);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/poster-styles", async (_req, res) => {
  try {
    const styles = await fetchPosterStyles();
    res.json(styles);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/conferences/:id/sync", async (req, res) => {
  try {
    const result = await syncConferenceAssets(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;

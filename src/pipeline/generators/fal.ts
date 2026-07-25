import { fal } from "@fal-ai/client";
import fs from "fs/promises";
import { GENERATION_CONFIG } from "./types.js";
import type {
  ImageGenerator,
  VideoGenerator,
  ImageGenOptions,
  VideoGenOptions,
} from "./types.js";

let configured = false;
function ensureConfigured(): void {
  if (configured) return;
  const key = process.env.FAL_KEY;
  if (!key) throw new Error("FAL_KEY is not set in the environment");
  fal.config({ credentials: key });
  configured = true;
}

async function download(url: string): Promise<Buffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download generated asset: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Extract the first media URL from a fal result, tolerating model-specific shapes. */
function firstMediaUrl(data: unknown): string {
  const d = data as {
    images?: Array<{ url?: string }>;
    image?: { url?: string };
    video?: { url?: string };
  };
  const url = d?.images?.[0]?.url ?? d?.image?.url ?? d?.video?.url;
  if (!url) throw new Error(`Unexpected fal result shape: ${JSON.stringify(data).slice(0, 500)}`);
  return url;
}

export class FalGenerator implements ImageGenerator, VideoGenerator {
  async generateImage(options: ImageGenOptions): Promise<Buffer> {
    ensureConfigured();
    const result = await fal.subscribe(GENERATION_CONFIG.imageModel, {
      input: {
        prompt: options.prompt,
        image_size: { width: options.width, height: options.height },
      },
    });
    return download(firstMediaUrl(result.data));
  }

  async generateVideo(options: VideoGenOptions): Promise<Buffer> {
    ensureConfigured();
    const imageBuffer = await fs.readFile(options.referenceImagePath);
    const uploaded = await fal.storage.upload(
      new Blob([new Uint8Array(imageBuffer)], { type: "image/png" })
    );
    const result = await fal.subscribe(GENERATION_CONFIG.videoModel, {
      input: {
        prompt: options.prompt,
        image_url: uploaded,
        duration: options.durationSeconds,
      },
    });
    return download(firstMediaUrl(result.data));
  }
}

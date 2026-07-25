export interface ImageGenOptions {
  prompt: string;
  width: number;
  height: number;
}

export interface VideoGenOptions {
  prompt: string;
  referenceImagePath: string; // absolute path to the scene still
  durationSeconds: number;    // 3-5s clips
}

export interface ImageGenerator {
  generateImage(options: ImageGenOptions): Promise<Buffer>;
}

export interface VideoGenerator {
  generateVideo(options: VideoGenOptions): Promise<Buffer>;
}

// Model IDs are config, not code — override via env to swap providers/models.
export const GENERATION_CONFIG = {
  imageModel: process.env.FAL_IMAGE_MODEL ?? "fal-ai/bytedance/seedream/v4/text-to-image",
  videoModel: process.env.FAL_VIDEO_MODEL ?? "bytedance/seedance-2.0/image-to-video",
};

import { createHash } from "node:crypto";
import { config } from "./config.js";

export interface SignedVideo {
  videoId: string;
  src: string;
  token: string;
  expires: number;
}

const safeVideoId = /^[A-Za-z0-9-]{1,64}$/;

export function signVideo(videoId: string): SignedVideo {
  if (!safeVideoId.test(videoId)) {
    throw new Error("Invalid video identifier");
  }

  const expires = Math.floor(Date.now() / 1000) + config.videoTokenTtlSeconds;
  const token = createHash("sha256")
    .update(`${config.bunnyTokenAuthKey}${videoId}${expires}`)
    .digest("hex");
  const params = new URLSearchParams({ token, expires: String(expires) });
  const src = `https://player.mediadelivery.net/embed/${config.bunnyLibraryId}/${videoId}?${params.toString()}`;

  return { videoId, src, token, expires };
}

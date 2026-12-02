import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { config } from "../apps/api/src/config.js";
import { signVideo } from "../apps/api/src/video.js";

describe("signVideo", () => {
  it("builds a deterministic embed url with a signed token", () => {
    const before = Math.floor(Date.now() / 1000);
    const signed = signVideo("video-abc-123");
    const after = Math.floor(Date.now() / 1000);

    expect(signed.videoId).toBe("video-abc-123");
    expect(signed.expires).toBeGreaterThanOrEqual(before + config.videoTokenTtlSeconds);
    expect(signed.expires).toBeLessThanOrEqual(after + config.videoTokenTtlSeconds);

    const expectedToken = createHash("sha256")
      .update(`${config.bunnyTokenAuthKey}video-abc-123${signed.expires}`)
      .digest("hex");
    expect(signed.token).toBe(expectedToken);

    const url = new URL(signed.src);
    expect(url.origin).toBe("https://player.mediadelivery.net");
    expect(url.pathname).toBe(`/embed/${config.bunnyLibraryId}/video-abc-123`);
    expect(url.searchParams.get("token")).toBe(expectedToken);
    expect(url.searchParams.get("expires")).toBe(String(signed.expires));
  });

  it("accepts the maximum identifier length and hyphens", () => {
    const id = "a-".repeat(32);
    expect(id).toHaveLength(64);
    expect(signVideo(id).videoId).toBe(id);
  });

  it.each(["", "abc/def", "abc_def", "abc.def", "a".repeat(65), "abc def"])(
    "rejects invalid identifier %j",
    (id) => {
      expect(() => signVideo(id)).toThrow("Invalid video identifier");
    },
  );
});

import "server-only";
import { put } from "@vercel/blob";

/**
 * Telnyx's recording links expire in about 10 minutes, so a voicemail is copied into Highlander's file storage
 * (an unguessable public link). Without storage set up, the Telnyx link is kept as it is.
 */
export async function keepRecording(url: string, sessionId: string): Promise<string> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return url;
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return url;
    const blob = await put(`voicemail/${sessionId.replace(/[^\w-]/g, "").slice(0, 60) || "call"}.mp3`, await res.arrayBuffer(), {
      access: "public",
      contentType: "audio/mpeg",
      addRandomSuffix: true,
    });
    return blob.url;
  } catch {
    return url;
  }
}

/** An uploaded greeting or voicemail drop (mp3/wav, up to 5 MB), stored for Telnyx to play. */
export async function storeGreeting(file: File, name: string): Promise<string> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error("File storage isn't set up (BLOB_READ_WRITE_TOKEN).");
  if (file.size > 5 * 1024 * 1024) throw new Error("Recordings must be 5 MB or smaller.");
  if (!/audio\/(mpeg|mp3|wav|x-wav|wave)/.test(file.type) && !/\.(mp3|wav)$/i.test(file.name)) throw new Error("Upload an MP3 or WAV recording.");
  const ext = /wav/i.test(file.type) || /\.wav$/i.test(file.name) ? "wav" : "mp3";
  const blob = await put(`voicemail/greetings/${name}.${ext}`, file, { access: "public", contentType: ext === "wav" ? "audio/wav" : "audio/mpeg", addRandomSuffix: true });
  return blob.url;
}

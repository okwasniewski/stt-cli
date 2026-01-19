import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { createWriteStream } from "node:fs";
import { spawn } from "node:child_process";

export const DEFAULT_VOICE_ID = "UgBBYS2sOqTuMpoF3BR0";
export const DEFAULT_MODEL_ID = "eleven_v3";

export interface TTSOptions {
  voice: string;
  model: string;
  stability: number;
  boost: number;
  speed: number;
  output?: string;
}

/**
 * Creates ElevenLabs client with API key from environment
 */
export function createClient(apiKey?: string): ElevenLabsClient {
  const key = apiKey ?? process.env.ELEVENLABS_API_KEY;
  if (!key) {
    throw new Error(
      "ELEVENLABS_API_KEY environment variable is required. " +
        "Get your API key at https://elevenlabs.io"
    );
  }
  return new ElevenLabsClient({ apiKey: key });
}

/**
 * Gets audio stream from ElevenLabs API
 */
export async function getAudioStream(
  client: ElevenLabsClient,
  text: string,
  options: TTSOptions
): Promise<AsyncIterable<Uint8Array>> {
  return client.textToSpeech.stream(options.voice, {
    text,
    modelId: options.model,
    outputFormat: "mp3_44100_128",
    voiceSettings: {
      stability: options.stability,
      similarityBoost: options.boost,
      useSpeakerBoost: true,
      speed: options.speed,
    },
  });
}

/**
 * Streams audio directly to mpv for immediate playback
 */
export async function streamToPlayer(
  audioStream: AsyncIterable<Uint8Array>
): Promise<void> {
  return new Promise((resolve, reject) => {
    const mpv = spawn("mpv", ["--no-video", "--no-terminal", "-"], {
      stdio: ["pipe", "ignore", "ignore"],
    });

    mpv.on("error", (err) => {
      reject(new Error(`Failed to start mpv: ${err.message}`));
    });

    mpv.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`mpv exited with code ${code}`));
      }
    });

    (async () => {
      try {
        for await (const chunk of audioStream) {
          if (!mpv.stdin.write(chunk)) {
            await new Promise<void>((r) => mpv.stdin.once("drain", r));
          }
        }
        mpv.stdin.end();
      } catch (err) {
        mpv.kill();
        reject(err);
      }
    })();
  });
}

/**
 * Streams audio to file
 */
export async function streamToFile(
  audioStream: AsyncIterable<Uint8Array>,
  filePath: string
): Promise<void> {
  const writeStream = createWriteStream(filePath);

  for await (const chunk of audioStream) {
    if (!writeStream.write(chunk)) {
      await new Promise<void>((r) => writeStream.once("drain", r));
    }
  }

  return new Promise((resolve, reject) => {
    writeStream.on("finish", () => resolve());
    writeStream.on("error", reject);
    writeStream.end();
  });
}

/**
 * Main TTS function - streams audio as it arrives
 */
export async function speak(text: string, options: TTSOptions): Promise<void> {
  const client = createClient();
  const audioStream = await getAudioStream(client, text, options);

  if (options.output) {
    await streamToFile(audioStream, options.output);
  } else {
    await streamToPlayer(audioStream);
  }
}

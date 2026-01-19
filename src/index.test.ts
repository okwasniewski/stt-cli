import { describe, it, expect, vi, afterEach } from "vitest";
import { createClient, getAudioStream, streamToFile, type TTSOptions } from "./tts.js";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { existsSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const defaultOptions: TTSOptions = {
  voice: "test-voice-id",
  model: "eleven_v3",
  stability: 0.5,
  boost: 0.75,
  speed: 1.0,
};

describe("createClient", () => {
  const originalEnv = process.env.ELEVENLABS_API_KEY;

  afterEach(() => {
    if (originalEnv) {
      process.env.ELEVENLABS_API_KEY = originalEnv;
    } else {
      delete process.env.ELEVENLABS_API_KEY;
    }
  });

  it("should create client with provided API key", () => {
    const client = createClient("test-api-key");
    expect(client).toBeInstanceOf(ElevenLabsClient);
  });

  it("should create client with env API key", () => {
    process.env.ELEVENLABS_API_KEY = "env-api-key";
    const client = createClient();
    expect(client).toBeInstanceOf(ElevenLabsClient);
  });

  it("should throw error when no API key provided", () => {
    delete process.env.ELEVENLABS_API_KEY;
    expect(() => createClient()).toThrow("ELEVENLABS_API_KEY");
  });
});

describe("getAudioStream", () => {
  it("should call ElevenLabs API with correct parameters", async () => {
    const mockAudioData = new Uint8Array([1, 2, 3, 4]);
    const mockStream = (async function* () {
      yield mockAudioData;
    })();

    const mockClient = {
      textToSpeech: {
        stream: vi.fn().mockResolvedValue(mockStream),
      },
    } as unknown as ElevenLabsClient;

    const result = await getAudioStream(mockClient, "Hello world", defaultOptions);

    expect(mockClient.textToSpeech.stream).toHaveBeenCalledWith("test-voice-id", {
      text: "Hello world",
      modelId: "eleven_v3",
      outputFormat: "mp3_44100_128",
      voiceSettings: {
        stability: 0.5,
        similarityBoost: 0.75,
        useSpeakerBoost: true,
        speed: 1.0,
      },
    });
    expect(result).toBeDefined();
  });

  it("should return iterable stream", async () => {
    const chunk1 = new Uint8Array([1, 2]);
    const chunk2 = new Uint8Array([3, 4]);
    const mockStream = (async function* () {
      yield chunk1;
      yield chunk2;
    })();

    const mockClient = {
      textToSpeech: {
        stream: vi.fn().mockResolvedValue(mockStream),
      },
    } as unknown as ElevenLabsClient;

    const result = await getAudioStream(mockClient, "Test", defaultOptions);
    const chunks: Uint8Array[] = [];
    for await (const chunk of result) {
      chunks.push(chunk);
    }
    expect(chunks.length).toBe(2);
    expect([...chunks[0], ...chunks[1]]).toEqual([1, 2, 3, 4]);
  });
});

describe("streamToFile", () => {
  const testFilePath = join(tmpdir(), "stt-test-output.mp3");

  afterEach(() => {
    if (existsSync(testFilePath)) {
      unlinkSync(testFilePath);
    }
  });

  it("should stream to file", async () => {
    const mockStream = (async function* () {
      yield new Uint8Array([1, 2, 3, 4]);
    })();
    await streamToFile(mockStream, testFilePath);
    expect(existsSync(testFilePath)).toBe(true);
  });
});

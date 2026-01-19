#!/usr/bin/env node

import { program } from "commander";
import { speak, DEFAULT_VOICE_ID, DEFAULT_MODEL_ID } from "./tts.js";

interface CLIOptions {
  voice: string;
  model: string;
  stability: number;
  boost: number;
  speed: number;
  output?: string;
}

function parseNumber(value: string, defaultValue: number): number {
  const parsed = parseFloat(value);
  return isNaN(parsed) ? defaultValue : parsed;
}

program
  .name("stt")
  .description("Text to Speech CLI using ElevenLabs API")
  .version("1.0.0")
  .argument("<text>", "Text to convert to speech")
  .option("-v, --voice <id>", "Voice ID", DEFAULT_VOICE_ID)
  .option("-m, --model <id>", "Model ID", DEFAULT_MODEL_ID)
  .option(
    "-s, --stability <number>",
    "Voice stability (0-1)",
    (v) => parseNumber(v, 0.5),
    0.5
  )
  .option(
    "-b, --boost <number>",
    "Similarity boost (0-1)",
    (v) => parseNumber(v, 0.75),
    0.75
  )
  .option(
    "--speed <number>",
    "Speech speed (0.5-2.0)",
    (v) => parseNumber(v, 1.0),
    1.0
  )
  .option("-o, --output <file>", "Save to file instead of playing")
  .action(async (text: string, opts: CLIOptions) => {
    try {
      await speak(text, {
        voice: opts.voice,
        model: opts.model,
        stability: opts.stability,
        boost: opts.boost,
        speed: opts.speed,
        output: opts.output,
      });
      if (opts.output) {
        console.log(`Audio saved to ${opts.output}`);
      }
    } catch (error) {
      console.error(
        "Error:",
        error instanceof Error ? error.message : String(error)
      );
      process.exit(1);
    }
  });

program.parse();

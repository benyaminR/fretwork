// The engine on the device, against a stand-in for react-native-audio-api that records what it is asked to play.
import { Settings } from "react-native";
import { audioEngine, replaceAudioEngine, type AudioEngine } from "./audio-engine";
import { deviceAudioEngine } from "./device-audio-engine";

interface Tone {
  frequency: number;
  startsAt?: number;
  stopsAt?: number;
  peak: { value: number; at: number }[];
  fade: { value: number; at: number }[];
  isHeard: boolean;
}

const mockLibrary = {
  sessionOptions: [] as unknown[],
  isResumed: false,
  currentTime: 0,
  tones: [] as Tone[],
  permission: "Granted",
  onAudioReady: undefined as undefined | ((event: { buffer: { sampleRate: number; getChannelData: (channel: number) => Float32Array } }) => void),
  recordingOptions: undefined as unknown,
  isRecording: false,
  sources: [] as { input: unknown; pitchCorrection: boolean; playbackRate: number; startsAt?: number; offset?: number; isHeard: boolean; isStopped: boolean }[],
  decoded: [] as unknown[],
  /** Decoding fails while this is true. */
  isDecodeBroken: false,
  /** What a decoded file holds: its first channel at 48 kHz. */
  fileSamples: new Float32Array(),
  /** Whether decoding a file fails, as for a path with no sound file. */
  isFileUnreadable: false,
};

jest.mock("react-native-audio-api", () => ({
  AudioManager: {
    setSystemOptions: (options: unknown) => mockLibrary.sessionOptions.push(options),
    requestRecordingPermissions: async () => mockLibrary.permission,
  },
  AudioContext: class {
    destination = { isDestination: true };
    sampleRate = 48000;
    get currentTime() {
      return mockLibrary.currentTime;
    }
    async resume() {
      mockLibrary.isResumed = true;
    }
    createOscillator() {
      const tone: Tone = { frequency: 440, peak: [], fade: [], isHeard: false };
      mockLibrary.tones.push(tone);
      return {
        frequency: {
          set value(hz: number) {
            tone.frequency = hz;
          },
        },
        // The gain's envelope and whether it reaches the speaker belong to the tone that goes through it.
        connect: (gain: { tone: Tone }) => {
          Object.assign(tone, { peak: gain.tone.peak, fade: gain.tone.fade, isHeard: gain.tone.isHeard });
          gain.tone = tone;
        },
        start: (at: number) => (tone.startsAt = at),
        stop: (at: number) => (tone.stopsAt = at),
      };
    }
    createGain() {
      const gain = {
        tone: { frequency: 0, peak: [], fade: [], isHeard: false } as Tone,
        gain: {
          setValueAtTime: (value: number, at: number) => gain.tone.peak.push({ value, at }),
          exponentialRampToValueAtTime: (value: number, at: number) => gain.tone.fade.push({ value, at }),
        },
        connect: (to: { isDestination?: boolean }) => (gain.tone.isHeard = !!to.isDestination),
        disconnect: () => (gain.tone.isHeard = false),
      };
      return gain;
    }
    async decodeAudioData(input: unknown) {
      mockLibrary.decoded.push(input);
      if (mockLibrary.isDecodeBroken) throw new Error("cannot decode");
      if (mockLibrary.isFileUnreadable) throw new Error("Unable to decode audio data");
      return { input, sampleRate: 48000, getChannelData: () => mockLibrary.fileSamples };
    }
    createBufferSource({ pitchCorrection }: { pitchCorrection: boolean }) {
      const source = { input: undefined as unknown, pitchCorrection, playbackRate: 1, startsAt: undefined as number | undefined, offset: undefined as number | undefined, isHeard: false, isStopped: false };
      mockLibrary.sources.push(source);
      return {
        set buffer(buffer: { input: unknown }) {
          source.input = buffer.input;
        },
        playbackRate: {
          set value(playbackRate: number) {
            source.playbackRate = playbackRate;
          },
        },
        connect: (to: { isDestination?: boolean }) => (source.isHeard = !!to.isDestination),
        getLatency: () => 0.05,
        start: (at: number, offset: number) => Object.assign(source, { startsAt: at, offset }),
        stop: () => (source.isStopped = true),
      };
    }
  },
  AudioRecorder: class {
    onAudioReady(options: unknown, callback: typeof mockLibrary.onAudioReady) {
      mockLibrary.recordingOptions = options;
      mockLibrary.onAudioReady = callback;
    }
    clearOnAudioReady() {
      mockLibrary.onAudioReady = undefined;
    }
    async start() {
      mockLibrary.isRecording = true;
    }
    async stop() {
      mockLibrary.isRecording = false;
    }
  },
}));

beforeEach(() => {
  mockLibrary.sessionOptions = [];
  mockLibrary.isResumed = false;
  mockLibrary.currentTime = 0;
  mockLibrary.tones = [];
  mockLibrary.sources = [];
  mockLibrary.decoded = [];
  mockLibrary.isDecodeBroken = false;
  mockLibrary.onAudioReady = undefined;
  mockLibrary.recordingOptions = undefined;
  mockLibrary.isRecording = false;
  mockLibrary.fileSamples = new Float32Array();
  mockLibrary.isFileUnreadable = false;
  Settings.set({ testMicFile: undefined });
});
afterEach(() => {
  jest.useRealTimers();
});

describe("the device's audio engine", () => {
  it("plays and records in one session through the speaker, its context resumed", () => {
    deviceAudioEngine();
    expect(mockLibrary.sessionOptions).toEqual([{ ios: { category: "playAndRecord", options: ["defaultToSpeaker", "allowBluetoothA2DP"] } }]);
    expect(mockLibrary.isResumed).toBe(true);
  });

  it("tells the time on the context's clock", () => {
    const engine = deviceAudioEngine();
    mockLibrary.currentTime = 12.5;
    expect(engine.now()).toBe(12.5);
  });

  it("schedules a click as a short tone at its time: beat 1 at 3 kHz and louder, the others at 2.2 kHz", () => {
    const engine = deviceAudioEngine();
    engine.scheduleClick(4, true);
    engine.scheduleClick(5, false);
    const [accent, beat] = mockLibrary.tones;
    expect(accent).toEqual({ frequency: 3000, startsAt: 4, stopsAt: 4.05, peak: [{ value: 1, at: 4 }], fade: [{ value: 0.001, at: 4.05 }], isHeard: true });
    expect(beat).toEqual({ frequency: 2200, startsAt: 5, stopsAt: 5.05, peak: [{ value: 0.6, at: 5 }], fade: [{ value: 0.001, at: 5.05 }], isHeard: true });
  });

  it("silences a scheduled click that is cancelled", () => {
    const engine = deviceAudioEngine();
    engine.scheduleClick(4, true).cancel();
    expect(mockLibrary.tones[0]!.isHeard).toBe(false);
  });

  it("starts a backing track pitch-corrected at its speed through the speaker, early by its latency so that it sounds on time", async () => {
    const engine = deviceAudioEngine();
    const backingTrack = await engine.startBackingTrack(7, { at: 10, speed: 0.8, from: 0 });
    expect(mockLibrary.sources).toEqual([{ input: 7, pitchCorrection: true, playbackRate: 0.8, startsAt: 9.95, offset: 0, isHeard: true, isStopped: false }]);
    backingTrack.stop();
    expect(mockLibrary.sources[0]!.isStopped).toBe(true);
  });

  it("goes on from a place in the backing track, and decodes each backing track once", async () => {
    const engine = deviceAudioEngine();
    await engine.startBackingTrack(7, { at: 10, speed: 0.5, from: 0 });
    await engine.startBackingTrack(7, { at: 30, speed: 0.5, from: 22.07 });
    expect(mockLibrary.sources[1]).toMatchObject({ input: 7, playbackRate: 0.5, startsAt: 29.95, offset: 22.07 });
    expect(mockLibrary.decoded).toEqual([7]);
  });

  it("starts a backing track decoded too late for its time from where it should be by now, so that it is still on the beat", async () => {
    const engine = deviceAudioEngine();
    mockLibrary.currentTime = 12;
    await engine.startBackingTrack(7, { at: 10, speed: 0.5, from: 4 });
    expect(mockLibrary.sources[0]).toMatchObject({ startsAt: 12, offset: 5.025 });
  });

  it("decodes a backing track again after it failed to", async () => {
    const engine = deviceAudioEngine();
    mockLibrary.isDecodeBroken = true;
    await expect(engine.startBackingTrack(7, { at: 10, speed: 1, from: 0 })).rejects.toThrow("cannot decode");
    mockLibrary.isDecodeBroken = false;
    await engine.startBackingTrack(7, { at: 10, speed: 1, from: 0 });
    expect(mockLibrary.decoded).toEqual([7, 7]);
  });

  it("keeps only the last backing track decoded, so that the songs played don't pile up in memory", async () => {
    const engine = deviceAudioEngine();
    await engine.startBackingTrack(7, { at: 10, speed: 1, from: 0 });
    await engine.startBackingTrack(8, { at: 10, speed: 1, from: 0 });
    await engine.startBackingTrack(7, { at: 10, speed: 1, from: 0 });
    expect(mockLibrary.decoded).toEqual([7, 8, 7]);
  });

  it("listens to one channel at the context's sample rate, and gives the mic's buffers, the first channel with its sample rate, until it stops listening", () => {
    const engine = deviceAudioEngine();
    const heard: [Float32Array, number][] = [];
    const stopListening = engine.listen((samples, sampleRate) => heard.push([samples, sampleRate]));
    expect(mockLibrary.isRecording).toBe(true);
    expect(mockLibrary.recordingOptions).toEqual({ sampleRate: 48000, bufferLength: 4096, channelCount: 1 });
    const samples = new Float32Array([0.1, -0.2]);
    mockLibrary.onAudioReady!({ buffer: { sampleRate: 44100, getChannelData: (channel) => (channel === 0 ? samples : new Float32Array()) } });
    expect(heard).toEqual([[samples, 44100]]);
    stopListening();
    expect(mockLibrary.isRecording).toBe(false);
    expect(mockLibrary.onAudioReady).toBeUndefined();
  });

  it("hears the -testMicFile sound instead of the mic, in buffers at the pace of the clock, going round it and on from where it stopped", async () => {
    jest.useFakeTimers();
    Settings.set({ testMicFile: "/Users/me/g-c-changes.wav" });
    mockLibrary.fileSamples = Float32Array.from({ length: 6000 }, (_, index) => index);
    const engine = deviceAudioEngine();
    const heard: [Float32Array, number][] = [];
    const stopListening = engine.listen((samples, sampleRate) => heard.push([samples, sampleRate]));
    await jest.advanceTimersByTimeAsync(0);
    expect(mockLibrary.isRecording).toBe(false);
    mockLibrary.currentTime = 4095 / 48000;
    await jest.advanceTimersByTimeAsync(50);
    expect(heard).toEqual([]);
    mockLibrary.currentTime = 4096 / 48000;
    await jest.advanceTimersByTimeAsync(50);
    expect(heard).toHaveLength(1);
    expect(heard[0]![0]).toHaveLength(4096);
    expect(heard[0]![0][4095]).toBe(4095);
    expect(heard[0]![1]).toBe(48000);
    stopListening();
    mockLibrary.currentTime = 10;
    await jest.advanceTimersByTimeAsync(50);
    expect(heard).toHaveLength(1);

    engine.listen((samples) => heard.push([samples, 0]));
    await jest.advanceTimersByTimeAsync(0);
    mockLibrary.currentTime = 10.1;
    await jest.advanceTimersByTimeAsync(50);
    expect(heard).toHaveLength(2);
    expect(heard[1]![0][0]).toBe(4096);
    expect(heard[1]![0][1903]).toBe(5999);
    expect(heard[1]![0][1904]).toBe(0);
  });

  it("hears nothing of the test mic file when it stops listening before the file is read", async () => {
    jest.useFakeTimers();
    Settings.set({ testMicFile: "/Users/ana/a-minor-pentatonic.wav" });
    mockLibrary.fileSamples = new Float32Array(4096 * 3);
    const engine = deviceAudioEngine();
    let buffers = 0;
    engine.listen(() => buffers++)();
    await jest.advanceTimersByTimeAsync(0);
    mockLibrary.currentTime = 10;
    await jest.advanceTimersByTimeAsync(10_000);
    expect(buffers).toBe(0);
    jest.useRealTimers();
  });

  it("hears silence when the test mic file can't be read", async () => {
    jest.useFakeTimers();
    Settings.set({ testMicFile: "/Users/ana/missing.wav" });
    mockLibrary.isFileUnreadable = true;
    const engine = deviceAudioEngine();
    let buffers = 0;
    const stopListening = engine.listen(() => buffers++);
    mockLibrary.currentTime = 10;
    await jest.advanceTimersByTimeAsync(10_000);
    expect(buffers).toBe(0);
    expect(mockLibrary.isRecording).toBe(false);
    stopListening();
    jest.useRealTimers();
  });

  it("listens to the mic when the test mic file is empty", () => {
    Settings.set({ testMicFile: "" });
    deviceAudioEngine().listen(() => undefined);
    expect(mockLibrary.isRecording).toBe(true);
  });

  it("listens to the mic when the test mic file is not a path", () => {
    Settings.set({ testMicFile: 1 });
    deviceAudioEngine().listen(() => undefined);
    expect(mockLibrary.isRecording).toBe(true);
  });

  it("asks for the mic, which it may use only when granted", async () => {
    const engine = deviceAudioEngine();
    mockLibrary.permission = "Granted";
    await expect(engine.askMic()).resolves.toBe(true);
    mockLibrary.permission = "Denied";
    await expect(engine.askMic()).resolves.toBe(false);
  });

  it("is the app's one engine, made the first time it is needed, until another takes its place", () => {
    const engine = audioEngine();
    expect(mockLibrary.sessionOptions).toHaveLength(1);
    expect(audioEngine()).toBe(engine);
    expect(mockLibrary.sessionOptions).toHaveLength(1);
    const fake = { now: () => 7 } as AudioEngine;
    replaceAudioEngine(fake);
    expect(audioEngine()).toBe(fake);
  });
});

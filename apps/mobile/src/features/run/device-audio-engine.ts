// The audio engine on the device: one react-native-audio-api AudioContext in a playAndRecord session, resumed
// after it is made, with the click, the track and the mic all on its clock. In the simulator, the app opened with
// `-testMicFile <full path>` hears that sound file instead of the mic.
import { Settings } from "react-native";
import { AudioContext, AudioManager, AudioRecorder, type AudioBuffer } from "react-native-audio-api";
import type { AudioEngine } from "./audio-engine";
import { clickTones } from "./metronome";

const clickSeconds = 0.05;
/** The mic's buffers: about 85 ms each at 48 kHz. */
const bufferLength = 4096;
/** How often the test sound file hands on what is due, in milliseconds. */
const fileTickMs = 20;

export function deviceAudioEngine(): AudioEngine {
  // Play and record through the speaker, not the earpiece a playAndRecord session uses by default.
  AudioManager.setSystemOptions({ ios: { category: "playAndRecord", options: ["defaultToSpeaker", "allowBluetoothA2DP"] } });
  const context = new AudioContext();
  void context.resume();
  let recorder: AudioRecorder | undefined;
  let testSound: Promise<AudioBuffer> | undefined;
  /** Where in the test sound file it goes on from: it goes round it, and on from where the last listening stopped. */
  let testSoundAt = 0;

  /** Hands on the test sound file's buffers as the clock goes, as the recorder would. */
  const listenToFile = (path: string, onBuffer: (samples: Float32Array, sampleRate: number) => void) => {
    let timer: ReturnType<typeof setInterval> | undefined;
    let isListening = true;
    void (testSound ??= context.decodeAudioData(path)).then((sound) => {
      if (!isListening) return;
      const samples = sound.getChannelData(0);
      const startedAt = context.currentTime;
      let handed = 0;
      timer = setInterval(() => {
        while (handed + bufferLength <= (context.currentTime - startedAt) * sound.sampleRate) {
          const buffer = new Float32Array(bufferLength);
          for (let index = 0; index < bufferLength; index++) buffer[index] = samples[(testSoundAt + index) % samples.length]!;
          testSoundAt = (testSoundAt + bufferLength) % samples.length;
          handed += bufferLength;
          onBuffer(buffer, sound.sampleRate);
        }
      }, fileTickMs);
    })
      // A file it can't read is heard as silence.
      .catch(() => undefined);
    return () => {
      isListening = false;
      clearInterval(timer);
    };
  };

  /** The last track decoded, kept so that resume and restart start on time; only one, as a song takes some 80 MB. */
  let decoded: { track: number; buffer: Promise<AudioBuffer> } | undefined;
  const decode = (track: number) => {
    if (decoded?.track !== track) {
      const buffer = context.decodeAudioData(track);
      const entry = { track, buffer };
      decoded = entry;
      // A track that failed to decode is decoded again the next time.
      buffer.catch(() => {
        if (decoded === entry) decoded = undefined;
      });
    }
    return decoded.buffer;
  };
  return {
    now: () => context.currentTime,

    scheduleClick(time, isAccent) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = isAccent ? clickTones.accent : clickTones.beat;
      gain.gain.setValueAtTime(isAccent ? 1 : 0.6, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + clickSeconds);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(time);
      oscillator.stop(time + clickSeconds);
      return { cancel: () => gain.disconnect() };
    },

    async startTrack(track, { at, rate, from }) {
      const buffer = await decode(track);
      const source = context.createBufferSource({ pitchCorrection: true });
      source.buffer = buffer;
      source.playbackRate.value = rate;
      source.connect(context.destination);
      // Decoded after its time (the first play of a song, on a slow device), it starts now from where it should be by now.
      const startsAt = at - source.getLatency();
      const lateBy = Math.max(0, context.currentTime - startsAt);
      source.start(startsAt + lateBy, from + lateBy * rate);
      return { stop: () => source.stop() };
    },

    listen(onBuffer) {
      const testMicFile: unknown = Settings.get("testMicFile");
      if (typeof testMicFile === "string" && testMicFile) return listenToFile(testMicFile, onBuffer);
      const listening = (recorder ??= new AudioRecorder());
      listening.onAudioReady({ sampleRate: context.sampleRate, bufferLength, channelCount: 1 }, ({ buffer }) => onBuffer(buffer.getChannelData(0), buffer.sampleRate));
      void listening.start();
      return () => {
        listening.clearOnAudioReady();
        void listening.stop();
      };
    },

    askMic: async () => (await AudioManager.requestRecordingPermissions()) === "Granted",
  };
}

// The audio engine on the device: one react-native-audio-api AudioContext in a playAndRecord session, resumed
// after it is made, with the click, the track and the mic all on its clock.
import { AudioContext, AudioManager, AudioRecorder, type AudioBuffer } from "react-native-audio-api";
import type { AudioEngine } from "./audio-engine";
import { clickTones } from "./metronome";

const clickSeconds = 0.05;
/** The mic's buffers: about 85 ms each at 48 kHz. */
const bufferLength = 4096;

export function deviceAudioEngine(): AudioEngine {
  // Play and record through the speaker, not the earpiece a playAndRecord session uses by default.
  AudioManager.setSystemOptions({ ios: { category: "playAndRecord", options: ["defaultToSpeaker", "allowBluetoothA2DP"] } });
  const context = new AudioContext();
  void context.resume();
  let recorder: AudioRecorder | undefined;
  /** Each track decoded once, so that resume and restart start on time. */
  const decoded = new Map<number, Promise<AudioBuffer>>();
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
      if (!decoded.has(track)) decoded.set(track, context.decodeAudioData(track));
      const buffer = await decoded.get(track)!;
      const source = context.createBufferSource({ pitchCorrection: true });
      source.buffer = buffer;
      source.playbackRate.value = rate;
      source.connect(context.destination);
      source.start(at - source.getLatency(), from);
      return { stop: () => source.stop() };
    },

    listen(onBuffer) {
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

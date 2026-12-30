import { magnitudes } from "./fft";

/** The magnitudes of the DFT of `ring` read from `start` round to its start, under a symmetric Hann window, by its definition. */
function slowMagnitudes(ring: Float32Array, start: number, bins: number) {
  const size = ring.length;
  return Array.from({ length: bins }, (_, bin) => {
    let real = 0;
    let imaginary = 0;
    for (let index = 0; index < size; index++) {
      const sample = ring[(start + index) % size]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * index) / (size - 1)));
      real += sample * Math.cos((2 * Math.PI * bin * index) / size);
      imaginary -= sample * Math.sin((2 * Math.PI * bin * index) / size);
    }
    return Math.hypot(real, imaginary);
  });
}

describe("magnitudes", () => {
  it("is the Hann-windowed spectrum of the ring, oldest sample at its start", () => {
    let seed = 7;
    const ring = Float32Array.from({ length: 64 }, () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
    const fast = Array.from(magnitudes(ring, 21, 30));
    slowMagnitudes(ring, 21, 30).forEach((magnitude, bin) => expect(fast[bin]).toBeCloseTo(magnitude, 9));
  });

  it("finds a sine in its bin, a quarter of its amplitude times the size, and half that in each neighbour", () => {
    const ring = Float32Array.from({ length: 1024 }, (_, index) => 0.8 * Math.sin((2 * Math.PI * 10 * index) / 1024));
    const spectrum = magnitudes(ring, 0, 13);
    expect(spectrum[10]).toBeCloseTo(204.8, 0);
    expect(spectrum[9]).toBeCloseTo(102.4, 0);
    expect(spectrum[11]).toBeCloseTo(102.4, 0);
    expect(spectrum[5]).toBeCloseTo(0, 0);
    expect(spectrum).toHaveLength(13);
  });
});

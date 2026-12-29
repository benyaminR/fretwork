// A Hann-windowed FFT of a ring of real samples: the spectrum detection listens to. The ring's even and odd samples
// are packed into one complex FFT of half its size, and only the low bins detection reads are taken out of it.

interface Tables {
  /** The turns of the half-size FFT, and of the step that splits it into the whole spectrum. */
  cos: Float64Array;
  sin: Float64Array;
  reversed: Uint32Array;
  window: Float64Array;
  real: Float64Array;
  imaginary: Float64Array;
}

const tablesBySize = new Map<number, Tables>();

function tablesOf(size: number): Tables {
  const known = tablesBySize.get(size);
  if (known) return known;
  const half = size / 2;
  const cos = new Float64Array(half);
  const sin = new Float64Array(half);
  for (let index = 0; index < half; index++) {
    cos[index] = Math.cos((2 * Math.PI * index) / size);
    sin[index] = -Math.sin((2 * Math.PI * index) / size);
  }
  const bits = Math.log2(half);
  const reversed = new Uint32Array(half);
  for (let index = 0; index < half; index++) {
    let flipped = 0;
    for (let bit = 0; bit < bits; bit++) flipped |= ((index >> bit) & 1) << (bits - 1 - bit);
    reversed[index] = flipped;
  }
  const window = new Float64Array(size);
  for (let index = 0; index < size; index++) window[index] = 0.5 - 0.5 * Math.cos((2 * Math.PI * index) / (size - 1));
  const tables = { cos, sin, reversed, window, real: new Float64Array(half), imaginary: new Float64Array(half) };
  tablesBySize.set(size, tables);
  return tables;
}

/** The magnitudes of the first `bins` bins of the spectrum of the whole `ring`, oldest sample at `start`. */
export function magnitudes(ring: Float32Array, start: number, bins: number): Float64Array {
  const size = ring.length;
  const half = size / 2;
  const { cos, sin, reversed, window, real, imaginary } = tablesOf(size);
  for (let index = 0; index < half; index++) {
    real[reversed[index]!] = ring[(start + 2 * index) % size]! * window[2 * index]!;
    imaginary[reversed[index]!] = ring[(start + 2 * index + 1) % size]! * window[2 * index + 1]!;
  }
  for (let span = 2; span <= half; span <<= 1) {
    const step = size / span;
    const reach = span >> 1;
    for (let first = 0; first < half; first += span)
      for (let offset = 0; offset < reach; offset++) {
        const turn = offset * step;
        const a = first + offset;
        const b = a + reach;
        const turnedReal = real[b]! * cos[turn]! - imaginary[b]! * sin[turn]!;
        const turnedImaginary = real[b]! * sin[turn]! + imaginary[b]! * cos[turn]!;
        real[b] = real[a]! - turnedReal;
        imaginary[b] = imaginary[a]! - turnedImaginary;
        real[a] = real[a]! + turnedReal;
        imaginary[a] = imaginary[a]! + turnedImaginary;
      }
  }
  const out = new Float64Array(bins);
  for (let bin = 0; bin < bins; bin++) {
    const mirror = (half - bin) % half;
    const evenReal = (real[bin]! + real[mirror]!) / 2;
    const evenImaginary = (imaginary[bin]! - imaginary[mirror]!) / 2;
    const oddReal = (imaginary[bin]! + imaginary[mirror]!) / 2;
    const oddImaginary = (real[mirror]! - real[bin]!) / 2;
    out[bin] = Math.hypot(evenReal + oddReal * cos[bin]! - oddImaginary * sin[bin]!, evenImaginary + oddReal * sin[bin]! + oddImaginary * cos[bin]!);
  }
  return out;
}

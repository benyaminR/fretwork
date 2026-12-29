// A radix-2 FFT in place, Hann windowed, over a ring of samples: the spectrum detection listens to.

interface Tables {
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
  const cos = new Float64Array(size / 2);
  const sin = new Float64Array(size / 2);
  for (let index = 0; index < size / 2; index++) {
    cos[index] = Math.cos((2 * Math.PI * index) / size);
    sin[index] = -Math.sin((2 * Math.PI * index) / size);
  }
  const bits = Math.log2(size);
  const reversed = new Uint32Array(size);
  for (let index = 0; index < size; index++) {
    let flipped = 0;
    for (let bit = 0; bit < bits; bit++) flipped |= ((index >> bit) & 1) << (bits - 1 - bit);
    reversed[index] = flipped;
  }
  const window = new Float64Array(size);
  for (let index = 0; index < size; index++) window[index] = 0.5 - 0.5 * Math.cos((2 * Math.PI * index) / (size - 1));
  const tables = { cos, sin, reversed, window, real: new Float64Array(size), imaginary: new Float64Array(size) };
  tablesBySize.set(size, tables);
  return tables;
}

/** The magnitudes of the first half of the spectrum of the whole `ring`, oldest sample at `start`. */
export function magnitudes(ring: Float32Array, start: number): Float64Array {
  const size = ring.length;
  const { cos, sin, reversed, window, real, imaginary } = tablesOf(size);
  for (let index = 0; index < size; index++) {
    real[reversed[index]!] = ring[(start + index) % size]! * window[index]!;
    imaginary[reversed[index]!] = 0;
  }
  for (let span = 2; span <= size; span <<= 1) {
    const half = span >> 1;
    const step = size / span;
    for (let first = 0; first < size; first += span)
      for (let offset = 0; offset < half; offset++) {
        const turn = offset * step;
        const a = first + offset;
        const b = a + half;
        const turnedReal = real[b]! * cos[turn]! - imaginary[b]! * sin[turn]!;
        const turnedImaginary = real[b]! * sin[turn]! + imaginary[b]! * cos[turn]!;
        real[b] = real[a]! - turnedReal;
        imaginary[b] = imaginary[a]! - turnedImaginary;
        real[a] = real[a]! + turnedReal;
        imaginary[a] = imaginary[a]! + turnedImaginary;
      }
  }
  const out = new Float64Array(size / 2);
  for (let index = 0; index < size / 2; index++) out[index] = Math.hypot(real[index]!, imaginary[index]!);
  return out;
}

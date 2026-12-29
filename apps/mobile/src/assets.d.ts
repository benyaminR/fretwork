// A bundled sound file: Metro gives its asset's number, which the audio engine decodes.
declare module "*.m4a" {
  const asset: number;
  export default asset;
}

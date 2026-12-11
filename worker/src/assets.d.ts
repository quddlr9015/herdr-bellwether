/** Pictures bundled as bytes (the "Data" rule in wrangler.jsonc). */
declare module "*.png" {
  const bytes: ArrayBuffer;
  export default bytes;
}

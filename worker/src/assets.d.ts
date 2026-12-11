/** Pictures bundled as bytes (the "Data" rule in wrangler.jsonc). */
declare module "*.png" {
  const bytes: ArrayBuffer;
  export default bytes;
}
declare module "*.webp" {
  const bytes: ArrayBuffer;
  export default bytes;
}

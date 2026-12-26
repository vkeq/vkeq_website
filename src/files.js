/** A file of public/. The single page has it inside as base64 text (scripts/build-single.mjs): there is no other file to ask for. */
export async function bytesOf(path, inside) {
  if (inside) {
    const text = atob(inside);
    const bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i); // Uint8Array.from takes a tenth of a second for this
    return bytes;
  }
  const r = await fetch(import.meta.env.BASE_URL + path);
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
}

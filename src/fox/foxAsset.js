// Keep a reversible visual-only comparison route without altering saved settings.
export function foxAssetPath(search = "") {
  return new URLSearchParams(search).get("classicFox") === "1"
    ? "/woodland/fox.glb" : "/woodland/fox-refined.glb";
}

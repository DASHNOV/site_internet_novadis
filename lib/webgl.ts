// Software renderers draw WebGL on the processor: a 3D scene runs there at a few frames per second.
// "Microsoft Basic Render Driver" is the Windows fallback, seen for instance on screens plugged into a DisplayLink dock.
const SOFTWARE = /swiftshader|basic render|llvmpipe|softpipe|software/i;

let cached: boolean | undefined;

// True when WebGL 2 runs on a graphics card, so a scroll-driven 3D scene can stay smooth.
export function hasHardwareWebgl() {
  if (cached !== undefined) return cached;
  try {
    const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    if (!gl) return (cached = false);
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return (cached = !SOFTWARE.test(renderer));
  } catch {
    return (cached = false);
  }
}

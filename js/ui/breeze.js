// 2.37.0: the breeze in the prayer card scene. A small WebGL picture bends the hanging palm leaves
// (more towards their tips, with a ripple running along them and slow gusts) and lets the palms and
// bushes beside the mosque sway. One canvas is kept and moved into each redraw of the card.
// It stops when the card is off screen or the page is hidden. Without WebGL, or with reduced
// motion, the two plain pictures stay as they are.
const FRAGMENT = `precision highp float;
varying vec2 v; uniform sampler2D mosque, palm; uniform float t;
const vec2 S = vec2(900., 577.);
float inside(vec2 u) { return step(0., u.x) * step(u.x, 1.) * step(0., u.y) * step(u.y, 1.); }
vec4 over(vec4 a, vec4 b) { return a + b * (1. - a.a); }
// A soft oval that moves; everything outside it stays exactly in place.
vec2 sway(vec2 p, vec2 c, vec2 r, float amp, float speed, float lag, float gust) {
  vec2 q = (p - c) / r; float w = 1. - smoothstep(.45, 1., length(q));
  float a = sin(t * speed + lag) + .45 * sin(t * speed * 2.3 + lag * 1.7 + q.x * 2.);
  return w * gust * amp * vec2(a, .35 * sin(t * speed * 1.6 + lag + q.x * 3.));
}
void main() {
  vec2 p = v * S;
  float gust = .72 + .28 * sin(t * .37) + .25 * sin(t * .61 + 1.3) * sin(t * .23);
  vec2 m = sway(p, vec2(310., 368.), vec2(54., 50.), 7., 1.5, 0., gust) + sway(p, vec2(245., 402.), vec2(36., 36.), 5.5, 1.7, 1., gust)
    + sway(p, vec2(862., 336.), vec2(46., 54.), 7.5, 1.4, 2.2, gust) + sway(p, vec2(395., 462.), vec2(36., 44.), 3., 1.9, .6, gust)
    + sway(p, vec2(150., 478.), vec2(110., 34.), 2.4, 1.8, 3., gust) + sway(p, vec2(760., 520.), vec2(130., 40.), 2.6, 1.6, 1.8, gust);
  vec4 col = texture2D(mosque, (p - m) / S);
  // Hanging leaves: held at the top edge, freer towards the tips.
  vec2 o = vec2(470., 0.), z = vec2(430., 210.), l = (p - o) / z;
  float free = pow(clamp(l.y * 1.15 + .15, 0., 1.25), 1.15), along = l.y * 2.6 + l.x * 3.4;
  float big = sin(t * 1.15 - along) + .4 * sin(t * 2.1 - along * 1.6 + 1.), flutter = sin(t * 5.2 + l.x * 46. - l.y * 12.);
  vec2 d = free * gust * vec2(34. * big + 2.6 * flutter, 15. * sin(t * 1.4 - along * 1.2 + .8) + 3. * flutter);
  vec2 u = (p - d - o) / z;
  gl_FragColor = over(texture2D(palm, u) * inside(u), col);
}`;
const VERTEX = "attribute vec2 a; varying vec2 v; void main() { v = vec2(a.x, 1. - a.y); gl_Position = vec4(a * 2. - 1., 0., 1.); }";
const STEP = 1000 / 31;

let canvas = null, gl = null, time = null, ready = false, failed = false, frame = 0, last = 0, observer = null, shown = true;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function setup() {
  canvas = document.createElement("canvas"); canvas.className = "sc-breeze";
  gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) { failed = true; return; }
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { failed = true; return; }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(program, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  time = gl.getUniformLocation(program, "t");
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  ["mosque", "palm"].forEach((name, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.uniform1i(gl.getUniformLocation(program, name), i); });
  canvas.addEventListener("webglcontextlost", () => { failed = true; stop(); document.querySelector(".hero-scene")?.classList.remove("breeze"); });
}
function draw(now) {
  const w = Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 2.5)), h = Math.round(canvas.clientHeight * Math.min(devicePixelRatio || 1, 2.5));
  if (!w || !h) return;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
  gl.uniform1f(time, (now / 1000) % 3600); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
function loop(now) {
  if (!canvas.isConnected || !shown || failed) { frame = 0; return; }
  if (now - last >= STEP - 4) { last = now; draw(now); }
  frame = requestAnimationFrame(loop);
}
function stop() { cancelAnimationFrame(frame); frame = 0; }

// Called after each drawing of the card.
export async function breeze() {
  const scene = document.querySelector(".hero-scene");
  if (!scene || failed || still()) return stop();
  if (!canvas) setup();
  if (failed) return;
  if (!ready) {
    const images = [scene.querySelector(".sc-mosque"), scene.querySelector(".sc-palm")];
    try { await Promise.all(images.map((i) => i.decode())); } catch { return; }
    if (failed) return;
    if (ready) return breeze();
    images.forEach((image, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); });
    ready = true;
    if (!scene.isConnected) return breeze();
  }
  scene.querySelector(".sc-mosque").after(canvas);
  scene.classList.add("breeze");
  draw(performance.now());
  observer?.disconnect();
  observer = new IntersectionObserver(([entry]) => { shown = entry.isIntersecting; if (shown && !frame) frame = requestAnimationFrame(loop); });
  observer.observe(scene); shown = true;
  if (!frame) frame = requestAnimationFrame(loop);
}
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (event) => {
  if (!event.matches) return breeze();
  stop(); canvas?.remove(); document.querySelector(".hero-scene")?.classList.remove("breeze");
});

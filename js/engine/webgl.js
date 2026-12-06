/* =========================================================================
   MOTEUR VISUEL — WEBGL2 (BRUME OR LIQUIDE, ÉCLIPSE, BOOM) & PARTICULES 2D
   ========================================================================= */

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;

const VERT_SRC = `#version 300 es
  const vec2 POS[3] = vec2[3](
    vec2(-1.0, -1.0),
    vec2( 3.0, -1.0),
    vec2(-1.0,  3.0)
  );
  void main() {
    gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
  }
`;

const FRAG_SRC = `#version 300 es
  precision highp float;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uProgress;
  uniform float uBoom;
  uniform float uTension;

  out vec4 outColor;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.54;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = rot * p * 2.04 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 res = max(uResolution, vec2(1.0));
    vec2 uv = gl_FragCoord.xy / res;
    vec2 p = (gl_FragCoord.xy - 0.5 * res) / min(res.x, res.y);

    float t = uTime * 0.24;

    // Brume dorée liquide fluide (double distorsion allégée pour la fluidité)
    vec2 q = vec2(
      fbm(p * 1.32 + vec2(t * 0.36, -t * 0.20)),
      fbm(p * 1.32 + vec2(-t * 0.26 + 3.1, t * 0.30 + 1.4))
    );
    float smoke = fbm(p * 1.52 + 1.9 * q + vec2(t * 0.16, uProgress * 1.25));

    // Traits & filaments dorés liquides
    float caust = 0.0;
    vec2 cp = p * (1.18 - 0.18 * uTension);
    for (float i = 1.0; i <= 3.0; i++) {
      cp += 0.19 * vec2(
        sin(cp.y * 2.3 + t * (0.95 + 0.18 * i) + i * 1.8),
        cos(cp.x * 2.1 - t * (0.82 + 0.14 * i) + i * 2.4)
      );
      float d = abs(sin(cp.x * 1.9 + cp.y * 1.45 + smoke * 3.1));
      caust += 0.026 / (d + 0.085);
    }
    caust = clamp(caust * 0.32, 0.0, 1.55);

    // Atténuation calme pendant la rétrospective (2023-2025) pour mettre en avant vidéos & textes
    float retroDim = smoothstep(0.26, 0.34, uProgress) * (1.0 - smoothstep(0.70, 0.76, uProgress));
    float dimMult = mix(1.0, 0.36, retroDim);

    // Palette Or Liquide / Ambre / Champagne
    vec3 colAct1 = vec3(0.78, 0.58, 0.22);
    vec3 col2023 = vec3(0.66, 0.44, 0.16);
    vec3 col2024 = vec3(0.88, 0.68, 0.30);
    vec3 col2025 = vec3(0.95, 0.76, 0.28);
    vec3 col2026 = vec3(0.98, 0.84, 0.46);

    vec3 mood = colAct1;
    mood = mix(mood, col2023, smoothstep(0.28, 0.36, uProgress));
    mood = mix(mood, col2024, smoothstep(0.43, 0.51, uProgress));
    mood = mix(mood, col2025, smoothstep(0.57, 0.65, uProgress));
    mood = mix(mood, col2026, smoothstep(0.83, 0.92, uProgress));

    vec3 base = vec3(0.0196, 0.0196, 0.0235);
    float mistStrength = mix(0.36, 0.52, smoothstep(0.82, 0.94, uProgress));
    mistStrength *= (1.0 - 0.56 * uTension) * dimMult;

    vec3 col = base;
    col += mood * pow(smoke, 1.55) * mistStrength;
    col += mix(mood, vec3(1.0, 0.92, 0.68), 0.45) * caust * (0.20 + 0.22 * smoothstep(0.82, 0.95, uProgress)) * (1.0 - 0.62 * uTension) * dimMult;

    // Faisceau cinéma descendant (Acte I)
    float act1Factor = 1.0 - smoothstep(0.12, 0.22, uProgress);
    float beamSpread = 0.24 + (1.0 - uv.y) * 0.48;
    float beam = exp(-pow((uv.x - 0.5) / beamSpread, 2.0) * 3.6) * smoothstep(0.08, 1.0, uv.y);
    col += vec3(0.98, 0.86, 0.54) * beam * (0.14 + 0.12 * smoke) * act1Factor;

    // Halo doré fixe et calme derrière la scène
    float centerGlow = exp(-dot(p * vec2(0.82, 1.12), p * vec2(0.82, 1.12)) * 2.5);
    col += mood * centerGlow * (0.14 + 0.06 * smoke) * (1.0 - 0.55 * uTension) * dimMult;

    // Acte III : Éclipse dorée adoucie + centre sombre pour garder les textes 100% lisibles
    if (uTension > 0.001) {
      float rad = length(p);
      float ringR = mix(0.28, 0.36, uTension);
      float ang = atan(p.y, p.x);
      float coronaNoise = fbm(vec2(cos(ang) * 2.4 + t, sin(ang) * 2.4 - t));
      float ringDist = abs(rad - ringR - (coronaNoise - 0.5) * 0.018);
      float eclipseRing = 0.0042 / (ringDist + 0.0095);
      float outerHalo = exp(-abs(rad - ringR) * 8.5) * (0.45 + 0.55 * coronaNoise);
      float textSafeZone = smoothstep(0.12, ringR + 0.02, rad);

      col *= mix(1.0, 0.18 + 0.82 * textSafeZone, uTension * 0.88);
      col += vec3(0.98, 0.82, 0.42) * eclipseRing * uTension * 0.34;
      col += vec3(0.86, 0.62, 0.22) * outerHalo * uTension * 0.28;
    }

    // Acte IV : Aurore Gala dorée (0.85 -> 1.00)
    float galaFactor = smoothstep(0.84, 0.96, uProgress);
    if (galaFactor > 0.001) {
      float shaft1 = exp(-pow((p.x + 0.35 - p.y * 0.32), 2.0) * 6.0);
      float shaft2 = exp(-pow((p.x - 0.38 + p.y * 0.28), 2.0) * 6.5);
      float aurora = (shaft1 + shaft2) * smoothstep(-0.6, 0.55, p.y) * (0.45 + 0.55 * smoke);
      col += vec3(0.98, 0.84, 0.48) * aurora * 0.18 * galaFactor;
    }

    // BOOM 2026 : Onde de choc radiale dorée
    if (uBoom > 0.001) {
      float rad = length(p);
      float shockR = (1.0 - uBoom) * 1.35 + 0.06;
      float wave = exp(-pow((rad - shockR) * 14.0, 2.0)) * uBoom;
      float coreFlash = exp(-rad * rad * 2.8) * pow(uBoom, 1.45);
      col += vec3(1.0, 0.92, 0.72) * (wave * 0.85 + coreFlash * 0.92);
    }

    // Vignette naturelle
    float vig = 1.0 - smoothstep(0.45, 1.38, length(p * vec2(0.88, 1.05)));
    col *= mix(0.54, 1.0, vig);

    // Grain cinéma 35mm subtil
    float grain = (hash(gl_FragCoord.xy + fract(uTime * 37.0) * 100.0) - 0.5) * 0.020;
    col += grain;

    col = col / (1.0 + col * 0.42);
    col = pow(max(col, 0.0), vec3(0.95));

    outColor = vec4(col, 1.0);
  }
`;

export function createWebGLEngine({ webglCanvas, fallbackBg, dustCanvas }) {
  const dustCtx = dustCanvas ? dustCanvas.getContext('2d') : null;
  let gl = null;
  let shaderProg = null;
  let uniforms = {};
  let webglReady = false;

  let W = window.innerWidth;
  let H = window.innerHeight;
  let particles = [];

  function initWebGL2() {
    try {
      gl = webglCanvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance'
      });
      if (!gl) throw new Error('WebGL2 non supporté');

      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          const info = gl.getShaderInfoLog(s);
          gl.deleteShader(s);
          throw new Error(info || 'Erreur shader');
        }
        return s;
      };

      const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
      const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
      shaderProg = gl.createProgram();
      gl.attachShader(shaderProg, vs);
      gl.attachShader(shaderProg, fs);
      gl.linkProgram(shaderProg);
      if (!gl.getProgramParameter(shaderProg, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(shaderProg) || 'Erreur link');
      }

      uniforms = {
        uResolution: gl.getUniformLocation(shaderProg, 'uResolution'),
        uTime: gl.getUniformLocation(shaderProg, 'uTime'),
        uProgress: gl.getUniformLocation(shaderProg, 'uProgress'),
        uBoom: gl.getUniformLocation(shaderProg, 'uBoom'),
        uTension: gl.getUniformLocation(shaderProg, 'uTension')
      };

      webglReady = true;
    } catch (err) {
      console.warn('Fallback CSS activé:', err.message);
      webglReady = false;
      if (fallbackBg) fallbackBg.classList.add('active');
    }

    if (webglCanvas) {
      webglCanvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        webglReady = false;
        if (fallbackBg) fallbackBg.classList.add('active');
      });
    }
  }

  function initParticles() {
    const count = W < 640 ? 22 : 34;
    particles = [];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * 9,
        vy: -(4 + Math.random() * 13),
        burstVx: 0,
        burstVy: 0,
        r: 0.75 + Math.random() * 1.9,
        alpha: 0.14 + Math.random() * 0.44,
        phase: Math.random() * Math.PI * 2,
        bokeh: Math.random() > 0.85
      });
    }
  }

  function triggerDustBurst() {
    const cx = W * 0.5;
    const cy = H * 0.5;
    for (const pt of particles) {
      const dx = pt.x - cx;
      const dy = pt.y - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const impulse = 180 + Math.random() * 340;
      pt.burstVx = (dx / dist) * impulse;
      pt.burstVy = (dy / dist) * impulse;
    }
  }

  function renderDust(dt, nowSec, scrollVel, boomVal, retroDim = 0) {
    if (!dustCtx) return;
    dustCtx.clearRect(0, 0, W, H);
    const velBoost = clamp(scrollVel * 950, -320, 320);
    const dustMult = lerp(1.0, 0.32, retroDim);

    for (const pt of particles) {
      pt.burstVx *= Math.exp(-3.2 * dt);
      pt.burstVy *= Math.exp(-3.2 * dt);

      pt.x += (pt.vx + pt.burstVx + Math.sin(nowSec * 0.45 + pt.phase) * 5) * dt;
      pt.y += (pt.vy + pt.burstVy - velBoost) * dt;

      if (pt.y < -20) { pt.y = H + 20; pt.x = Math.random() * W; }
      if (pt.y > H + 20) { pt.y = -20; pt.x = Math.random() * W; }
      if (pt.x < -20) pt.x = W + 20;
      if (pt.x > W + 20) pt.x = -20;

      const twinkle = 0.65 + 0.35 * Math.sin(nowSec * 1.4 + pt.phase);
      const a = clamp((pt.alpha * twinkle + boomVal * 0.25) * dustMult, 0, 0.9);
      const streakY = clamp(Math.abs(velBoost) * 0.085, 0, 26);

      if (streakY > 2.2) {
        dustCtx.strokeStyle = `rgba(243, 227, 188, ${(a * 0.72).toFixed(3)})`;
        dustCtx.lineWidth = pt.r * 0.9;
        dustCtx.beginPath();
        dustCtx.moveTo(pt.x, pt.y);
        dustCtx.lineTo(pt.x, pt.y + Math.sign(velBoost || 1) * streakY);
        dustCtx.stroke();
      } else if (pt.bokeh) {
        dustCtx.fillStyle = `rgba(212, 175, 55, ${(a * 0.18).toFixed(3)})`;
        dustCtx.beginPath();
        dustCtx.arc(pt.x, pt.y, pt.r * 2.6, 0, Math.PI * 2);
        dustCtx.fill();
        dustCtx.fillStyle = `rgba(243, 227, 188, ${(a * 0.55).toFixed(3)})`;
        dustCtx.beginPath();
        dustCtx.arc(pt.x, pt.y, pt.r * 1.05, 0, Math.PI * 2);
        dustCtx.fill();
      } else {
        dustCtx.fillStyle = `rgba(243, 227, 188, ${a.toFixed(3)})`;
        dustCtx.beginPath();
        dustCtx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        dustCtx.fill();
      }
    }
  }

  function resize(width, height) {
    W = width;
    H = height;

    const glDpr = Math.min(window.devicePixelRatio || 1, 0.85);
    if (webglCanvas) {
      webglCanvas.width = Math.max(1, Math.floor(W * glDpr));
      webglCanvas.height = Math.max(1, Math.floor(H * glDpr));
      if (gl) gl.viewport(0, 0, webglCanvas.width, webglCanvas.height);
    }

    const dustDpr = Math.min(window.devicePixelRatio || 1, 2);
    if (dustCanvas && dustCtx) {
      dustCanvas.width = Math.max(1, Math.floor(W * dustDpr));
      dustCanvas.height = Math.max(1, Math.floor(H * dustDpr));
      dustCtx.setTransform(dustDpr, 0, 0, dustDpr, 0, 0);
    }

    initParticles();
  }

  function render({ dt, nowSec, progress, boom, tension, scrollVel, retroDim }) {
    if (webglReady && gl && shaderProg) {
      gl.useProgram(shaderProg);
      gl.uniform2f(uniforms.uResolution, webglCanvas.width, webglCanvas.height);
      gl.uniform1f(uniforms.uTime, nowSec);
      gl.uniform1f(uniforms.uProgress, progress);
      gl.uniform1f(uniforms.uBoom, boom);
      gl.uniform1f(uniforms.uTension, tension);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    renderDust(dt, nowSec, scrollVel, boom, retroDim);
  }

  initWebGL2();

  return {
    resize,
    render,
    triggerDustBurst,
    isWebGLReady: () => webglReady
  };
}

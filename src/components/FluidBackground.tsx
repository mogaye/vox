import React, { useEffect, useRef } from 'react';
import { FLUID_PRESETS } from '../types/audio';

interface FluidBackgroundProps {
  isPlaying?: boolean;
  intense?: boolean;
  presetId?: string;
}

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [0.1, 0.4, 0.85];
  const n = Number.parseInt(clean, 16);
  if (Number.isNaN(n)) return [0.1, 0.4, 0.85];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const VERT_SRC = `#version 300 es
in vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;

uniform vec2 u_resolution;
uniform float u_time;
uniform float u_playing;
uniform float u_intense;
uniform int u_mode;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;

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
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

const mat2 ROT = mat2(0.80, -0.60, 0.60, 0.80);

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.52;
  for (int i = 0; i < 4; i++) {
    v += amp * noise(p);
    p = ROT * p * 1.92 + vec2(1.7, 9.2);
    amp *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution.xy;
  vec2 p = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / min(u_resolution.x, u_resolution.y);
  float t = u_time;
  vec3 cObsidian = vec3(0.006, 0.009, 0.022);
  vec3 col = cObsidian;

  if (u_mode == 0) {
    // 0: Vagues liquides (Domain Warping haute dynamique)
    vec2 q = vec2(fbm(p * 1.15 + vec2(0.0, t * 0.42)), fbm(p * 1.15 + vec2(5.2, -t * 0.34)));
    vec2 r = vec2(fbm(p * 1.35 + 1.85 * q + vec2(1.7, t * 0.55)), fbm(p * 1.35 + 1.85 * q + vec2(8.3, -t * 0.44)));
    float f = fbm(p * 1.1 + 1.75 * r + vec2(t * 0.22, -t * 0.18));
    col = mix(cObsidian, u_c1, smoothstep(0.24, 0.62, f));
    col = mix(col, u_c3, smoothstep(0.35, 0.78, q.x) * 0.78);
    col = mix(col, u_c2, smoothstep(0.52, 0.88, f) * smoothstep(0.22, 0.84, length(q)) * 0.92);
    col += u_c3 * pow(smoothstep(0.25, 0.86, length(r)), 2.2) * 0.32;
  } else if (u_mode == 1) {
    // 1: Rubans de soie cinétiques
    float w1 = sin(p.x * 2.4 + t * 0.95 + sin(p.y * 1.8 - t * 0.55) * 1.4);
    float w2 = cos(p.y * 2.1 - t * 0.82 + fbm(p * 1.4 + t * 0.3) * 3.1);
    float w3 = sin((p.x - p.y) * 2.8 + t * 1.1 + w1 * 0.9);
    float r1 = smoothstep(0.15, 0.95, 0.5 + 0.5 * w1) * smoothstep(-0.3, 0.85, w2);
    float r2 = smoothstep(0.35, 0.98, 0.5 + 0.5 * w3);
    float ribbonGlow = pow(max(0.0, 1.0 - abs(p.y + w1 * 0.28) * 1.65), 1.8);
    col = mix(cObsidian, u_c1, r1 * 0.9);
    col += u_c2 * ribbonGlow * 0.85;
    col += u_c3 * r2 * 0.48;
  } else if (u_mode == 2) {
    // 2: Vortex nébuleux
    float rad = length(p);
    float ang = atan(p.y, p.x);
    float swirl = ang + rad * 2.6 - t * 0.55;
    vec2 sp = vec2(cos(swirl), sin(swirl)) * (0.45 + rad * 1.15);
    float f = fbm(sp + vec2(t * 0.22, -t * 0.18));
    float arm = smoothstep(0.28, 0.82, f + 0.35 * sin(swirl * 2.0));
    col = mix(cObsidian, u_c1, smoothstep(0.15, 0.72, f));
    col = mix(col, u_c3, arm * smoothstep(1.25, 0.12, rad) * 0.85);
    col += u_c2 * pow(arm, 2.0) * smoothstep(1.1, 0.05, rad) * 0.75;
  } else if (u_mode == 3) {
    // 3: Plasma / Lave fluide (métaballes)
    float field = 0.0;
    float colorMix = 0.0;
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      vec2 center = vec2(
        sin(t * (0.45 + fi * 0.09) + fi * 2.1) * 0.65,
        cos(t * (0.38 + fi * 0.11) + fi * 1.4) * 0.48
      );
      float d = length(p - center);
      float contrib = 0.075 / (d * d + 0.045);
      field += contrib;
      colorMix += contrib * (0.5 + 0.5 * sin(fi * 1.7 + t * 0.6));
    }
    float body = smoothstep(0.95, 1.9, field);
    float core = smoothstep(1.75, 3.2, field);
    vec3 blobCol = mix(u_c1, u_c3, clamp(colorMix / max(0.01, field), 0.0, 1.0));
    col = mix(cObsidian, blobCol, body * 0.92);
    col += u_c2 * core * 0.85;
  } else if (u_mode == 4) {
    // 4: Aurore boréale (rideaux lumineux)
    float xWave = p.x * 2.1 + sin(p.y * 1.4 + t * 0.6) * 0.7;
    float curtain1 = fbm(vec2(xWave + t * 0.25, p.y * 0.45 - t * 0.35));
    float curtain2 = fbm(vec2(xWave * 1.6 - t * 0.32, p.y * 0.55 - t * 0.22));
    float heightMask = smoothstep(-0.75, 0.35, p.y) * smoothstep(0.95, -0.1, p.y);
    float rays = pow(smoothstep(0.32, 0.82, curtain1), 1.5) * heightMask;
    float rays2 = pow(smoothstep(0.36, 0.86, curtain2), 1.7) * heightMask;
    col = mix(cObsidian, u_c1, rays * 0.95);
    col += u_c2 * rays2 * 0.9;
    col += u_c3 * (rays * rays2) * 0.85;
  } else if (u_mode == 5) {
    // 5: Ondes aquatiques / Caustiques concentriques
    vec2 p1 = p - vec2(sin(t * 0.4) * 0.3, cos(t * 0.35) * 0.22);
    vec2 p2 = p - vec2(cos(t * 0.32) * 0.35, sin(t * 0.45) * 0.25);
    float w1 = sin(length(p1) * 10.5 - t * 2.1 + fbm(p * 1.5) * 2.0);
    float w2 = sin(length(p2) * 9.0 - t * 1.75 + fbm(p * 1.8 + 3.0) * 2.0);
    float crest = smoothstep(0.15, 0.95, 0.5 + 0.25 * (w1 + w2));
    float caustic = pow(max(0.0, 0.5 + 0.25 * (w1 + w2)), 3.0);
    col = mix(cObsidian, u_c1, crest * 0.85);
    col += u_c2 * caustic * 0.95;
    col += u_c3 * smoothstep(0.4, 0.9, fbm(p + t * 0.25)) * 0.45;
  } else if (u_mode == 6) {
    // 6: Braises / Flammes fluides ascendantes
    vec2 fp = vec2(p.x * 1.4, p.y * 1.15 - t * 0.45);
    float swirl = fbm(fp + vec2(sin(p.y * 2.0 - t * 0.7) * 0.35, 0.0));
    float ember = fbm(fp * 2.1 + swirl * 1.9 + vec2(0.0, -t * 0.55));
    float plume = smoothstep(0.22, 0.78, ember + (0.35 - p.y * 0.35));
    col = mix(cObsidian, u_c1, smoothstep(0.15, 0.65, swirl));
    col = mix(col, u_c3, plume * 0.82);
    col += u_c2 * pow(plume, 2.4) * 0.92;
  } else if (u_mode == 7) {
    // 7: Turbulence prismatique / Orage électrique fluide
    vec2 ep = p * 1.3;
    float n1 = fbm(ep + vec2(t * 0.35, -t * 0.25));
    float n2 = fbm(ep * 1.7 + vec2(-t * 0.4, t * 0.3) + n1 * 1.6);
    float ridge = 1.0 - abs(n1 - n2) * 3.8;
    float arc = pow(clamp(ridge, 0.0, 1.0), 3.2);
    col = mix(cObsidian, u_c1, smoothstep(0.2, 0.75, n1));
    col = mix(col, u_c3, smoothstep(0.35, 0.85, n2) * 0.7);
    col += u_c2 * arc * 1.05;
  } else if (u_mode == 8) {
    // 8: Dunes nocturnes (strates fluides horizontales apaisantes)
    float accum = 0.0;
    vec3 dunesCol = cObsidian;
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      float yLine = -0.5 + fi * 0.24
        + sin(p.x * (1.2 + fi * 0.25) + t * (0.45 + fi * 0.08) + fi) * 0.14
        + fbm(vec2(p.x * 0.9 + t * 0.2, fi * 2.1)) * 0.18;
      float band = smoothstep(0.24, -0.08, abs(p.y - yLine));
      vec3 layerTint = mix(u_c1, mix(u_c3, u_c2, fi / 4.0), 0.35 + fi * 0.15);
      dunesCol = mix(dunesCol, layerTint, band * 0.55);
      accum += band * 0.25;
    }
    col = dunesCol + u_c2 * pow(clamp(accum, 0.0, 1.0), 2.2) * 0.38;
  } else if (u_mode == 9) {
    // 9: Cristal liquide (cellules organiques lumineuses douces)
    vec2 cp = p * 2.1 + vec2(sin(t * 0.3) * 0.3, cos(t * 0.25) * 0.3);
    vec2 ci = floor(cp);
    vec2 cf = fract(cp);
    float minD = 4.0;
    float secondD = 4.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 neighbor = vec2(float(x), float(y));
        float h = hash(ci + neighbor);
        vec2 pt = neighbor + 0.5 + 0.38 * vec2(sin(t * 0.65 + h * 6.28), cos(t * 0.58 + h * 4.12)) - cf;
        float d = length(pt);
        if (d < minD) {
          secondD = minD;
          minD = d;
        } else if (d < secondD) {
          secondD = d;
        }
      }
    }
    float edge = smoothstep(0.26, 0.01, secondD - minD);
    float core = smoothstep(0.95, 0.12, minD);
    col = mix(cObsidian, u_c1, core * 0.85);
    col = mix(col, u_c3, smoothstep(0.25, 0.85, minD) * 0.65);
    col += u_c2 * pow(edge, 1.6) * 0.85;
  } else if (u_mode == 10) {
    // 10: Nébuleuse d'étoiles (nuages cosmiques lents + scintillement subtil)
    vec2 np = p * 1.15;
    float cloud1 = fbm(np + vec2(t * 0.18, -t * 0.12));
    float cloud2 = fbm(np * 1.8 - vec2(t * 0.14, t * 0.18) + cloud1 * 1.4);
    col = mix(cObsidian, u_c1, smoothstep(0.28, 0.78, cloud1));
    col = mix(col, u_c3, smoothstep(0.42, 0.88, cloud2) * 0.75);
    col += u_c2 * pow(cloud1 * cloud2, 1.7) * 0.9;
    // Étoiles douces scintillantes
    vec2 sp = floor(p * 34.0);
    float starHash = hash(sp);
    if (starHash > 0.968) {
      vec2 center = fract(p * 34.0) - 0.5;
      float twinkle = 0.45 + 0.55 * sin(t * 2.2 + starHash * 40.0);
      float star = smoothstep(0.28, 0.02, length(center)) * twinkle;
      col += mix(vec3(1.0), u_c2, 0.45) * star * 0.85;
    }
  } else {
    // 11: Encre calligraphique dans l'eau (longs courants sinueux)
    vec2 ip = p;
    for (int i = 0; i < 3; i++) {
      float fi = float(i) + 1.0;
      ip += vec2(
        sin(ip.y * (1.8 * fi) + t * 0.45) / (2.2 * fi),
        cos(ip.x * (1.6 * fi) - t * 0.38) / (2.2 * fi)
      );
    }
    float ink1 = fbm(ip * 1.2 + vec2(t * 0.12, 0.0));
    float ink2 = sin(ip.x * 2.8 + ip.y * 2.2 + t * 0.4) * 0.5 + 0.5;
    col = mix(cObsidian, u_c1, smoothstep(0.22, 0.72, ink1));
    col = mix(col, u_c3, smoothstep(0.4, 0.92, ink2) * 0.65);
    col += u_c2 * pow(ink1 * ink2, 1.9) * 0.88;
  }

  float edgeFade = 1.0 - smoothstep(0.5, 1.42, length(uv - vec2(0.5, 0.52)));
  col *= mix(0.65, 1.12, edgeFade);
  col *= mix(0.95, 1.2, u_intense);
  col *= mix(0.92, 1.1, u_playing);
  // Garder un léger assombrissement en mode bibliothèque pour un contraste parfait des textes
  col *= mix(0.76, 1.0, u_intense);

  float dither = (hash(gl_FragCoord.xy + fract(u_time) * 100.0) - 0.5) / 255.0;
  outColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

export const FluidBackground: React.FC<FluidBackgroundProps> = ({
  isPlaying = false,
  intense = false,
  presetId = 'ocean_waves',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playingRef = useRef(isPlaying);
  const intenseRef = useRef(intense);
  const presetRef = useRef(presetId);

  playingRef.current = isPlaying;
  intenseRef.current = intense;
  presetRef.current = presetId;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'low-power',
    });

    let rafId = 0;
    let time = 10.0;
    let lastTs = performance.now();

    if (gl) {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      const prog = vs && fs ? gl.createProgram() : null;

      if (vs && fs && prog) {
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);

        if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          const buf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
            gl.STATIC_DRAW
          );

          const posLoc = gl.getAttribLocation(prog, 'a_pos');
          gl.enableVertexAttribArray(posLoc);
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

          const resLoc = gl.getUniformLocation(prog, 'u_resolution');
          const timeLoc = gl.getUniformLocation(prog, 'u_time');
          const playLoc = gl.getUniformLocation(prog, 'u_playing');
          const intenseLoc = gl.getUniformLocation(prog, 'u_intense');
          const modeLoc = gl.getUniformLocation(prog, 'u_mode');
          const c1Loc = gl.getUniformLocation(prog, 'u_c1');
          const c2Loc = gl.getUniformLocation(prog, 'u_c2');
          const c3Loc = gl.getUniformLocation(prog, 'u_c3');

          let playMix = playingRef.current ? 1 : 0;
          let intenseMix = intenseRef.current ? 1 : 0;
          let curC1 = hexToRgb01('#07269c');
          let curC2 = hexToRgb01('#239cc7');
          let curC3 = hexToRgb01('#0f5ad4');

          const resize = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 1.0);
            const scale = 0.65 * dpr;
            canvas.width = Math.max(480, Math.floor(window.innerWidth * scale));
            canvas.height = Math.max(270, Math.floor(window.innerHeight * scale));
            gl.viewport(0, 0, canvas.width, canvas.height);
          };
          resize();
          window.addEventListener('resize', resize);

          const render = (now: number) => {
            const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
            lastTs = now;

            const preset =
              FLUID_PRESETS.find((p) => p.id === presetRef.current) ?? FLUID_PRESETS[0];

            const activeSpeed = preset.speed * (playingRef.current ? 0.28 : 0.18);
            time += dt * activeSpeed;

            playMix += ((playingRef.current ? 1 : 0) - playMix) * Math.min(1, dt * 3);
            intenseMix += ((intenseRef.current ? 1 : 0) - intenseMix) * Math.min(1, dt * 3);

            const targetC1 = hexToRgb01(preset.colors[0]);
            const targetC2 = hexToRgb01(preset.colors[1]);
            const targetC3 = hexToRgb01(preset.colors[2]);

            const lerpRate = Math.min(1, dt * 5);
            for (let k = 0; k < 3; k++) {
              curC1[k] += (targetC1[k] - curC1[k]) * lerpRate;
              curC2[k] += (targetC2[k] - curC2[k]) * lerpRate;
              curC3[k] += (targetC3[k] - curC3[k]) * lerpRate;
            }

            gl.useProgram(prog);
            gl.uniform2f(resLoc, canvas.width, canvas.height);
            gl.uniform1f(timeLoc, time);
            gl.uniform1f(playLoc, playMix);
            gl.uniform1f(intenseLoc, intenseMix);
            gl.uniform1i(modeLoc, preset.mode);
            gl.uniform3f(c1Loc, curC1[0], curC1[1], curC1[2]);
            gl.uniform3f(c2Loc, curC2[0], curC2[1], curC2[2]);
            gl.uniform3f(c3Loc, curC3[0], curC3[1], curC3[2]);
            gl.drawArrays(gl.TRIANGLES, 0, 6);

            rafId = requestAnimationFrame(render);
          };

          rafId = requestAnimationFrame(render);
          return () => {
            cancelAnimationFrame(rafId);
            window.removeEventListener('resize', resize);
            gl.deleteBuffer(buf);
            gl.deleteProgram(prog);
            gl.deleteShader(vs);
            gl.deleteShader(fs);
          };
        }
      }
    }

    // Repli Canvas 2D
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const resize2d = () => {
      canvas.width = Math.max(360, Math.floor(window.innerWidth * 0.4));
      canvas.height = Math.max(220, Math.floor(window.innerHeight * 0.4));
    };
    resize2d();
    window.addEventListener('resize', resize2d);

    const draw2d = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const preset = FLUID_PRESETS.find((p) => p.id === presetRef.current) ?? FLUID_PRESETS[0];
      time += dt * preset.speed * 0.35;
      const w = canvas.width;
      const h = canvas.height;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#02040a';
      ctx.fillRect(0, 0, w, h);

      preset.colors.forEach((hex, idx) => {
        const [r, g, b] = hexToRgb01(hex).map((v) => Math.round(v * 255));
        const cx = (0.5 + Math.sin(time * (0.55 + idx * 0.15) + idx * 2.1) * 0.28) * w;
        const cy = (0.5 + Math.cos(time * (0.48 + idx * 0.12) + idx * 1.4) * 0.24) * h;
        const rr = 0.44 * Math.max(w, h);
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.78)`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw2d);
    };
    rafId = requestAnimationFrame(draw2d);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize2d);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-fluid-bg="true"
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 0,
        pointerEvents: 'none',
      }}
    />
  );
};

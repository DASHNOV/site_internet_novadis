"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { MotionValue } from "framer-motion";
import * as THREE from "three";
import { ease, lens, shots } from "./alarm-journey-timeline";
import { SLOT } from "./alarm-journey-path";

const vertex = `
  varying vec2 v;
  void main() {
    v = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }
`;

const ground = `
  varying vec2 v;
  uniform vec3 field, core, operators;
  uniform float t, network;
  float pad(vec2 p, vec2 size) {
    vec2 d = abs(p) - size;
    float edge = length(max(d,0.));
    return .28 * exp(-edge * 1.15) + .21 * exp(-edge * 7.);
  }
  float route(vec2 p, vec2 a, vec2 b) {
    vec2 dir = b - a;
    float along = clamp(dot(p-a,dir) / dot(dir,dir),0.,1.);
    float d = length(p-a-dir*along);
    float beam = abs(d-.07);
    float pulse = pow(.5+.5*cos(6.283*along-t),6.);
    return (.9+pulse) * (.99*exp(-beam*75.) + .45*exp(-d*6.));
  }
  void main() {
    vec2 p = vec2(v.x,-v.y);
    vec2 a = field.xz, b = core.xz, c = operators.xz + vec2(0.,1.3);
    vec2 px = max(fwidth(p),vec2(.0001));
    vec2 cell = abs(fract(p-.5)-.5)/px;
    float grid = 1. - smoothstep(.1,.85,min(cell.x,cell.y));
    float pin = 1. - smoothstep(.6,1.55,length(cell));
    float light = pad(p-b,vec2(1.75,1.5));
    light += network * (pad(p-a,vec2(2.8,1.9)) + pad(p-c,vec2(2.7,2.4)));
    light += network * (route(p,a,b) + route(p,b,c));
    float fog = 1. - smoothstep(7.,23.,length(p));
    vec3 col = vec3(.043,.071,.125);
    col += fog * (vec3(.047,.285,.44)*light + vec3(.10,.24,.31)*(.19*grid+.72*pin));
    gl_FragColor = vec4(col,1.);
  }
`;

export function Ground({ field, core, operators, progress }: Record<"field" | "core" | "operators", THREE.Vector3> & { progress: MotionValue<number> }) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({
    field: { value: field }, core: { value: core }, operators: { value: operators }, t: { value: 0 }, network: { value: 1 },
  }), [field, core, operators]);
  useFrame(({ clock }) => {
    if (!material.current) return;
    material.current.uniforms.t.value = clock.elapsedTime * 1.2;
    material.current.uniforms.network.value = 1 - ease(progress.get(), shots.overview[2], shots.field[1]);
  });
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.284}>
      <planeGeometry args={[110, 110]} />
      <shaderMaterial ref={material} uniforms={uniforms} vertexShader={vertex} fragmentShader={ground} />
    </mesh>
  );
}

const scan = `
  varying vec2 v;
  uniform float phase, alarm, fade;
  void main() {
    float x = v.x - .68 * floor(v.x/.68+.5);
    float slot = 1. - smoothstep(.24,.28,abs(x));
    float y = v.y + 1.09277;
    float row = fract((y-.16)/.04445);
    float pass = exp(-abs(phase-y-abs(v.x)*.39)*6.);
    float led = smoothstep(.945,.99,cos(x*134.)) * smoothstep(.72,.96,cos(row*6.283-2.));
    vec3 col = vec3(.21,.64,.85) * (.72*led + pass*(.55 + .44*led));
    float core = 1.-smoothstep(.2,.27,abs(v.x));
    float d = abs(v.y);
    float slit = 1.-smoothstep(.0012,.002,d);
    col += vec3(.94,.267,.267) * alarm * core * (slit + .48*exp(-d*62.));
    gl_FragColor = vec4(col,fade * slot * (1.-smoothstep(.88,.96,abs(v.y))));
  }
`;

export function Processing({ progress }: { progress: MotionValue<number> }) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({
    phase: { value: 0 }, alarm: { value: 0 }, fade: { value: 0 },
  }), []);
  useFrame(() => {
    const p = progress.get();
    const u = material.current?.uniforms;
    if (!u) return;
    u.phase.value = 2.8 - 3.2 * ease(p, lens.reveal, shots.core[2]);
    u.alarm.value = ease(p, shots.core[1], shots.core[2]);
    u.fade.value = ease(p, lens.reveal, shots.core[1]);
  });
  return (
    <mesh position={[0, SLOT.y, SLOT.z + 0.001]}>
      <planeGeometry args={[1.92, 1.94]} />
      <shaderMaterial ref={material} uniforms={uniforms} vertexShader={vertex} fragmentShader={scan}
        transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </mesh>
  );
}

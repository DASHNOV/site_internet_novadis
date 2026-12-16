"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { MotionValue } from "framer-motion";
import * as THREE from "three";
import { ease, lens, rack, ramp } from "./alarm-journey-timeline";
import { GLASS, OPTIC_RADIUS } from "./alarm-journey-path";

// Raw programs keep the same cache key when the stations and their lights disappear.
const vertexHeader = `
  precision highp float;
  out vec4 clip;
`;
const fragmentHeader = `
  precision highp float;
  in vec4 clip;
  out vec4 pixel;
`;

const mask = `
  uniform float uAspect, uOpen, uExit, uFlight, uZoom, uRadius, uFocus;
  vec2 viewport() {
    vec2 p = clip.xy / clip.w * .5;
    p.x *= uAspect;
    p.y += .04;
    return p;
  }
  float irisEdge(vec2 p) {
    float r = length(p) / uRadius;
    float sector = fract((atan(p.y,p.x) + uFocus * .5 + r * .8) * 1.4324);
    return (r * cos((sector-.5)*.698) - .33 - .32*uFocus) * uRadius;
  }
  float aperture(vec2 p) {
    float radius = length(vec2(uAspect, 1.)) * .55;
    float alpha = smoothstep(-.09,.025,length(p) - mix(-.1,radius,uExit));
    if (uRadius < 2. * max(uAspect,1.)) {
      alpha = (1. - smoothstep(-.009,.003,irisEdge(p))) * uOpen;
    }
    return alpha;
  }
  vec2 bend(float depth) {
    float t = uFlight * 6.283185;
    float k = depth * depth * min(1.,uRadius*.64);
    return vec2(sin(t - depth * 2.4), cos(t * 1.3 + depth)) * k * .13;
  }
`;

const planeVertex = vertexHeader + `
  in vec3 position;
  void main() {
    clip = vec4(position.xy,0.,1.);
    gl_Position = clip;
  }
`;

const glassVertex = `
  varying vec2 v;
  void main() {
    v = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }
`;

const glassFragment = `
  varying vec2 v;
  uniform float uFocus;
  void main() {
    float r = length(v);
    float a = atan(v.y,v.x);
    float pupil = .33 + .32 * uFocus;
    float sector = fract((a + uFocus * .5 + r * .8) * 1.4324);
    float edge = r * cos((sector - .5) * .698) - pupil;
    vec3 blue = vec3(.10,.52,.79);
    vec3 c = vec3(.016,.039,.079) + blue * .05;
    float blades = smoothstep(-.009,.004,edge) * (1. - smoothstep(.72,.74,r));
    c += blades * (vec3(.04,.081,.13) + blue * .24 * sector * sector);
    c += blue * (.16 * exp(-abs(r-.78)*110.) + .48 * exp(-abs(r-.93)*140.));
    c += blue * exp(-abs(edge) * 100.) * .82;
    c += blue * (.09 + .08 * sin(r*260.)) * smoothstep(.75,.82,r);
    float arc = length(v + vec2(.23,-.27));
    c += vec3(.42,.73,.92) * pow(max(0.,1.-abs(arc-.74)),36.) * smoothstep(.35,.91,r);
    c += vec3(.48,.78,.96) * exp(-length(v-vec2(-.35,.47))*25.);
    gl_FragColor = vec4(c,1.);
  }
`;

export function Optic({ progress, radius }: { progress: MotionValue<number>; radius: number }) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uFocus: { value: 0 } }), []);
  useFrame(() => {
    if (material.current) material.current.uniforms.uFocus.value = ease(progress.get(), lens.align, lens.inside);
  });
  return (
    <mesh scale={radius} rotation-y={Math.PI / 2}>
      <circleGeometry args={[1, 96]} />
      <shaderMaterial ref={material} polygonOffset polygonOffsetUnits={-1} uniforms={uniforms} vertexShader={glassVertex} fragmentShader={glassFragment} />
    </mesh>
  );
}

const tunnel = fragmentHeader + mask + `
  void main() {
    vec2 uv = viewport();
    float alpha = aperture(uv);
    if (alpha <= 0.) discard;
    vec2 p = uv - bend(1.);
    float r = length(p);
    vec2 q = uv - bend(1. / (1. + 2. * r));
    float d = max(.005, length(q));
    float angle = atan(q.y,q.x);
    float z = uZoom / d;
    vec3 c = vec3(.012,.036,.085);
    vec3 blue = vec3(.11,.57,.84);
    c += blue * (.38 * exp(-r*7.) + .43 * exp(-r*42.));
    c += blue * (.05 + .05 * sin(4.*angle + z*.4)) * exp(-d*1.6);
    float phase = z * .68 + uFlight * 5.;
    float ring = abs(fract(phase) - .5);
    float aa = max(.003, fwidth(phase));
    float segment = smoothstep(-.45,.1,cos(angle * 3. + floor(phase)*5.));
    float fade = smoothstep(.048,.15,d) * (1. - smoothstep(.6,1.3,d));
    float ticks = smoothstep(.94,.99,cos(angle * 96. + z*2.));
    float line = 1. - smoothstep(0.,aa*1.4+.004,ring);
    c += blue * fade * (.18 * exp(-ring*18.) + line * .56 + ticks * .46 * (1. - smoothstep(.01,.042,ring))) * segment;
    if (uRadius < 2. * max(uAspect,1.)) {
      float edge = irisEdge(uv);
      vec2 cell = uv*176.;
      float row = floor(cell.y);
      float jitter = fract(sin(row*62.7)*471.31);
      cell.x = cell.x * (.38 + jitter) + jitter*12.;
      vec2 tile = floor(cell);
      float id = fract(sin(dot(tile,vec2(23.41,63.83)))*1743.13);
      float pixels = smoothstep(.08,.2,fract(cell.x)) * (1.-smoothstep(.77,1.,fract(cell.y)));
      float dissolve = exp(-abs(edge + .04 * id)*37.) * pixels;
      c += blue * (.58*exp(-abs(edge)*130.) + dissolve*(.24+.68*id));
    }
    pixel = vec4(c,alpha);
  }
`;

const backplane = fragmentHeader + `
  uniform float uAspect, uOpen, uExit, uFlight, uZoom;

  float stripe(float d, float width, float aa) {
    return 1. - smoothstep(width, width + aa, abs(d));
  }
  void main() {
    vec2 p = clip.xy * vec2(uAspect,1.) * .5;
    p.y += .04 * (1. - uExit);
    float slit = mix(.002,.58,uOpen*uOpen);
    float alpha = (1.-smoothstep(slit,slit+.009,abs(p.y))) * smoothstep(0.,.16,uOpen);
    float hole = max(abs(p.x) * .556, abs(p.y));
    float border = hole - mix(-.02,max(.55,uAspect*.29),uExit*uExit);
    alpha *= smoothstep(-.012,.003,border);
    if (alpha <= 0.) discard;

    vec3 blue = vec3(.21,.64,.85);
    vec3 red = vec3(.94,.267,.267);
    float w = min(.68,uAspect*.405);
    vec2 box = p / vec2(w,.245);
    float scale = max(max(abs(box.x),abs(box.y)),.025);
    vec2 surface = box / scale;
    float z = uZoom / scale;
    float run = z + uFlight * 6.;
    float board = step(abs(box.x),abs(box.y));
    float lane = mix(surface.y,surface.x,board);
    float a = abs(lane);
    float visibility = smoothstep(.04,.44,scale);
    float aa = clamp(fwidth(lane),.001,.05);
    float dz = clamp(fwidth(run),.0005,.12);
    float lower = step(p.y,0.) * board;
    float split = lower * (.13 + .22 * smoothstep(.45,1.3,z));
    float bus = max(0.,a - split);
    float trace = bus * mix(9.,19.,board);
    float channel = floor(trace);
    float id = fract(channel * .618 + step(0.,lane) * .21);
    float span = fract(run * .32);
    float elbow = .32 * step(.42,span) * (1.-step(.72,span));
    float wire = abs(fract(trace) - .34 - elbow);
    float join = min(abs(span-.42),abs(span-.72));
    float bridge = stripe(join,.001,dz*.32) * stripe(fract(trace)-.5,.16,aa*12.);
    float ink = max(bridge,stripe(wire,.018,aa*13.));
    float packet = fract(run * (.58 + id*.24) + id*5.);
    float streak = smoothstep(.62,.95,packet)*(1.-smoothstep(.95,1.,packet));
    float pins = stripe(fract(trace)-.34,.095,aa*11.) * stripe(fract(run*1.6)-.48,.06,dz*1.6);
    float plate = fract(run * .74);
    float crossbar = stripe(plate-.5,.002,dz);
    float traffic = (ink * (.21 + .9*streak) + .21 * exp(-wire*9.) + .47*pins) * (.44+.56*id);
    vec3 col = vec3(.012,.036,.078) + blue * .24 * exp(-scale*2.9);
    col += blue * visibility * smoothstep(split,split+.04,a) * traffic;
    col += blue * visibility * (.15*crossbar + .14*exp(-abs(plate-.5)*16.) + .47*exp(-(1.-a)*56.));
    col += blue * visibility * (1.-board) * .23 * stripe(fract(a*4.)-.08,.045,aa*4.);

    float mid = abs(p.x) / w;
    float road = mid / max(.06, -box.y);
    float lead = mix(.54,.04,smoothstep(.22,.82,uFlight));
    float trail = -box.y - lead;
    float packetWidth = max(.035, lead*.17);
    float chip = max(mid/packetWidth,abs(trail)/(.025+lead*.046));
    float rails = stripe(road-.108,.009,aa) + .48*stripe(road-.064,.004,aa);
    float pulse = exp(-abs(trail)*3.2);
    col += red * smoothstep(.0,.11,-box.y) * (.18+.73*pulse) *
      (rails + .47*exp(-abs(road-.105)*17.) + .28*exp(-road*7.));
    col += red * (1.-smoothstep(.82,1.,chip) + .67*exp(-chip*.83));
    col += vec3(.18,.32,.25) * stripe(chip-.78,.067,.12);
    col += red * exp(-abs(border)*135.) * smoothstep(0.,.14,uExit);
    pixel = vec4(col,alpha);
  }
`;

const strandVertex = vertexHeader + mask + `
  in vec2 uv;
  in vec4 seed;
  out vec3 light;
  void main() {
    float flow = uFlight * (1. + seed.y * .38);
    float z = mix(.16,14.,uv.y*uv.y);
    float depth = z / (1. + z);
    float angle = seed.x * 6.283185 + seed.z * .16 + z * .064;
    vec2 dir = vec2(cos(angle),sin(angle));
    float radius = .48 + .64 * seed.w;
    float offset = uv.x * 2. - 1.;
    float width = (.006 + .027 * seed.z * seed.z);
    vec2 pos = (dir * radius + vec2(-dir.y,dir.x)*width*offset) * uZoom / z + bend(depth);
    pos.y -= .04;
    clip = vec4(pos * vec2(2./uAspect,2.) * z, 0., z);
    gl_Position = clip;
    float packet = seed.w * 19. + z * .18 + flow * 2.6;
    light = vec3(offset,packet,(.25+.75*seed.y)*(1.-smoothstep(5.,14.,z)));
  }
`;

const strandFragment = fragmentHeader + mask + `
  in vec3 light;
  void main() {
    float r = abs(light.x);
    float head = exp(-10. * fract(light.y));
    float edge = exp(-r*4.5) + .11 * (1.-r);
    float intensity = light.z * (.24 + 1.32*head);
    vec3 col = vec3(.21,.64,.85);
    col += vec3(.38,.29,.17) * head;
    pixel = vec4(col, intensity * edge * aperture(viewport()));
  }
`;

function seeds(count: number) {
  const values = new Float32Array(count * 4);
  let state = 173;
  for (let i = 0; i < values.length; i++) {
    state = (state * 16807) % 2147483647;
    values[i] = i % 4 === 0 ? i / values.length : state / 2147483647;
  }
  return values;
}

export function Fibre({ progress, light, field }: { progress: MotionValue<number>; light: boolean; field: THREE.Vector3 }) {
  const group = useRef<THREE.Group>(null);
  const back = useRef<THREE.RawShaderMaterial>(null);
  const glass = useMemo(() => GLASS.clone().add(field), [field]);
  const shell = useRef<THREE.RawShaderMaterial>(null);
  const fibres = useRef<THREE.RawShaderMaterial>(null);
  const count = light ? 96 : 224;
  const data = useMemo(() => seeds(count), [count]);
  const uniforms = useMemo(() => ({
    uAspect: { value: 1 }, uOpen: { value: 0 }, uExit: { value: 0 },
    uRadius: { value: 1 }, uFocus: { value: 0 }, uFlight: { value: 0 }, uZoom: { value: 1 },
  }), []);

  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const scene = useThree((state) => state.scene);

  useEffect(() => {
    if (group.current) void gl.compileAsync(group.current, camera, scene);
  }, [gl, camera, scene]);

  useFrame(({ size, camera }) => {
    if (!group.current || !back.current || !shell.current || !fibres.current) return;
    const p = progress.get();
    const alarm = p >= rack.open;
    const cue = alarm ? rack : lens;
    group.current.visible = (alarm ? p > rack.open : p > lens.align) && p < cue.end;
    if (!group.current.visible) return;
    back.current.visible = alarm;
    shell.current.visible = fibres.current.visible = !alarm;
    const zoom = camera.projectionMatrix.elements[5] * .5;
    const radius = p < lens.inside ? zoom * OPTIC_RADIUS / camera.position.distanceTo(glass) : 100;
    for (let i = 0; i < (alarm ? 1 : 2); i++) {
      const u = (alarm ? back.current : i === 0 ? shell.current : fibres.current).uniforms;
      u.uAspect.value = size.width / size.height;
      u.uOpen.value = alarm ? ease(p, rack.open, rack.inside) : ease(p, lens.align, lens.open);
      u.uExit.value = ease(p, cue.reveal, cue.end);
      u.uFlight.value = ramp(p, cue.open, cue.end);
      u.uZoom.value = zoom * Math.min(1, radius * .83);
      u.uRadius.value = radius;
      u.uFocus.value = ease(p, lens.align, lens.inside);
    }
  });

  return (
    <group ref={group}>
      <mesh frustumCulled={false} renderOrder={100}>
        <planeGeometry args={[2, 2]} />
        <rawShaderMaterial glslVersion={THREE.GLSL3} ref={back} transparent depthTest={false} depthWrite={false} uniforms={uniforms}
          vertexShader={planeVertex} fragmentShader={backplane} />
      </mesh>
      <mesh frustumCulled={false} renderOrder={100}>
        <planeGeometry args={[2, 2]} />
        <rawShaderMaterial glslVersion={THREE.GLSL3} ref={shell} transparent depthTest={false} depthWrite={false} uniforms={uniforms}
          vertexShader={planeVertex} fragmentShader={tunnel} />
      </mesh>
      <instancedMesh args={[undefined, undefined, count]} frustumCulled={false} renderOrder={101}>
        <planeGeometry args={[1, 1, 1, light ? 28 : 48]}>
          <instancedBufferAttribute attach="attributes-seed" args={[data, 4]} />
        </planeGeometry>
        <rawShaderMaterial glslVersion={THREE.GLSL3} ref={fibres} transparent depthTest={false} depthWrite={false} blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide} forceSinglePass uniforms={uniforms} vertexShader={strandVertex} fragmentShader={strandFragment} />
      </instancedMesh>
    </group>
  );
}

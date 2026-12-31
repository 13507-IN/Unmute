import * as T from 'three';

// A seeded field keeps the miniature's surface grain and layout stable across visits.
export function randomSource(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function surfaces() {
  const n = 128;
  const random = randomSource(43);
  const height = new Float32Array(n * n);
  for (let size = 4; size <= n; size *= 2) {
    const grid = Float32Array.from({ length: size * size }, random);
    const at = (x: number, y: number) => grid[(y % size) * size + (x % size)];
    for (let i = 0; i < height.length; i++) {
      const u = ((i % n) / n) * size,
        v = (Math.floor(i / n) / n) * size;
      const x = Math.floor(u),
        y = Math.floor(v);
      const a = T.MathUtils.lerp(at(x, y), at(x + 1, y), u - x);
      const b = T.MathUtils.lerp(at(x, y + 1), at(x + 1, y + 1), u - x);
      height[i] += (T.MathUtils.lerp(a, b, v - y) - 0.5) / Math.sqrt(size);
    }
  }
  function texture(fn: (x: number, y: number) => number[]) {
    const bytes = new Uint8Array(n * n * 4);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        bytes.set(
          fn(i, j).map((v) => T.MathUtils.clamp(v, 0, 255)),
          4 * (j * n + i),
        );
      }
    const map = new T.DataTexture(bytes, n, n);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.generateMipmaps = true;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.magFilter = T.LinearFilter;
    map.needsUpdate = true;
    return map;
  }
  const h = (x: number, y: number) => height[((y + n) % n) * n + ((x + n) % n)];
  const normalMap = texture((x, y) => [
    128 + 200 * (h(x - 1, y) - h(x + 1, y)),
    128 + 200 * (h(x, y - 1) - h(x, y + 1)),
    255,
    255,
  ]);
  // R = local occlusion, G = roughness. Supplement with contact shadows at ground level.
  const mask = texture((x, y) => [239 + 50 * h(x, y), 203 + 115 * h(x, y), 0, 255]);
  const ao = texture((x, y) => [
    255,
    255,
    255,
    125 * Math.max(0, 1 - Math.hypot(x - 64, y - 64) / 64) ** 1.6,
  ]);
  const finish = new T.MeshStandardMaterial({
    normalMap,
    normalScale: new T.Vector2(0.52, 0.52),
    roughnessMap: mask,
    aoMap: mask,
  });
  const foliage = finish.clone();
  // Thin leaves scatter warm light back through their shaded side.
  foliage.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 lightDir = normalize(mat3(viewMatrix) * vec3(-.65, .76, -.2));
      float through = pow(max(dot(-normal, lightDir),0.),1.6);
      outgoingLight += diffuseColor.rgb * vec3(0.52,0.36,0.13) * through;
      #include <opaque_fragment>`,
    );
  };
  const shade = new T.MeshBasicMaterial({
    map: ao,
    transparent: true,
    depthWrite: false,
    color: 0x382339,
  });
  const water = new T.MeshStandardMaterial({
    color: 0x49cadd,
    normalMap,
    roughnessMap: mask,
    roughness: 0.32,
    metalness: 0.12,
  });
  const clock = { value: 0 };
  water.onBeforeCompile = (shader) => {
    shader.uniforms.tide = clock;
    shader.fragmentShader =
      'uniform float tide;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `vec2 swell = vNormalMapUv * vec2(28.,3.);
       vec3 a = texture2D(normalMap,swell + vec2(.04,.08)*tide).xyz*2.-1.;
       vec3 b = texture2D(normalMap,swell*1.9 - vec2(.07,.04)*tide).xyz*2.-1.;
       normal = normalize(tbn*vec3((a.xy+b.xy)*.42,1.));`,
      );
  };
  const lit = finish.clone();
  const pool = new T.MeshBasicMaterial({
    map: ao, color: 0xffa338, transparent: true, blending: T.AdditiveBlending, depthWrite: false,
  });
  function night(enabled: boolean) {
    lit.emissive.set(enabled ? 0xffae49 : 0x000000);
    water.emissive.set(enabled ? 0x06435b : 0x000000);
    pool.visible = enabled;
  }
  night(false);
  return { finish, foliage, shade, water, lit, pool, night, clock, maps: [normalMap, mask, ao] };
}

// Linear, floating-point equirectangular sky with a high-radiance solar disk.
export function daylight(scene: T.Scene, lowPower: boolean) {
  const width = 256,
    height = 128;
  const data = new Uint16Array(width * height * 4);
  const sun = new T.Vector3(-0.65, 0.76, -0.2).normalize();
  const sky = new T.Color();
  const dir = new T.Vector3();
  const zenith = new T.Color(0x67baff);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const phi = Math.PI * (y / height - 0.5),
        theta = 2 * Math.PI * (x / width - 0.5);
      dir.set(Math.cos(phi) * Math.cos(theta), Math.sin(phi), Math.cos(phi) * Math.sin(theta));
      sky.set(0xfff3d9).lerp(zenith, Math.max(0, dir.y) ** 0.55);
      if (dir.y < 0) sky.multiplyScalar(0.45);
      const glow = Math.max(0, sun.dot(dir)) ** 450 * 20;
      data.set(
        [sky.r + glow, sky.g + glow * 0.84, sky.b + glow * 0.54, 1].map(T.DataUtils.toHalfFloat),
        4 * (y * width + x),
      );
    }
  const map = new T.DataTexture(data, width, height, T.RGBAFormat, T.HalfFloatType);
  map.mapping = T.EquirectangularReflectionMapping;
  map.needsUpdate = true;
  scene.environment = map;
  scene.background = new T.Color(0xffefdc);
  scene.environmentIntensity = 0.78;
  const key = new T.DirectionalLight(0xffebc0, 2.32);
  key.position.copy(sun).multiplyScalar(72);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(lowPower ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -51, right: 51, top: 51, bottom: -51, near: 4, far: 150 });
  key.shadow.normalBias = 0.032;
  key.shadow.bias = -0.00018;
  scene.add(key);
  return {
    night(enabled: boolean) {
      scene.environmentIntensity = enabled ? 0.13 : 0.78;
      key.color.set(enabled ? 0x94baff : 0xffebc0);
      key.intensity = enabled ? 0.84 : 2.32;
      const horizon = enabled ? 0x302e60 : 0xffefdc;
      scene.background = new T.Color(horizon);
      scene.fog?.color.set(horizon);
    },
    dispose() {
      map.dispose();
      key.shadow.dispose();
    },
  };
}

// Two exposure samples for moving details only. The HUD lives outside this pass.
export function grading(renderer: T.WebGLRenderer, lowPower: boolean) {
  const frames = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, { samples: lowPower ? 2 : 4 }));
  const screen = new T.Scene();
  const lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const fx = new T.ShaderMaterial({
    uniforms: {
      current: { value: frames[0].texture },
      previous: { value: frames[1].texture },
      blur: { value: 0 },
    },
    vertexShader: 'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `
      varying vec2 v;
      uniform sampler2D current, previous;
      uniform float blur;
      void main() {
        vec3 col = mix(texture2D(current,v).rgb,texture2D(previous,v).rgb,blur);
        col = col * vec3(1.055,1.015,.965) + vec3(.009,.012,.027);
        col = mix(vec3(dot(col,vec3(.2126,.7152,.0722))),col,1.13);
        col *= 1.03 - .32*dot(v-.5,v-.5);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), fx);
  screen.add(quad);
  let last = 0;
  return {
    resize(w: number, h: number) {
      frames.forEach((f) => f.setSize(w, h));
      last = 0;
    },
    draw(scene: T.Scene, camera: T.Camera, time: number, moving: boolean) {
      renderer.setRenderTarget(frames[0]);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      fx.uniforms.current.value = frames[0].texture;
      fx.uniforms.previous.value = frames[1].texture;
      fx.uniforms.blur.value = moving && last && time - last < 90 ? 0.18 : 0;
      last = time;
      renderer.render(screen, lens);
      frames.reverse();
    },
    dispose() {
      frames.forEach((f) => f.dispose());
      fx.dispose();
      quad.geometry.dispose();
    },
  };
}

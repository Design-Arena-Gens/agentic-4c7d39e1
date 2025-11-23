'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

function createNoiseTexture(size = 512): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context not available');

  const imageData = ctx.createImageData(size, size);
  for (let i = 0; i < imageData.data.length; i += 4) {
    const v = Math.floor(180 + 50 * (Math.random() - 0.5)); // stone base tint
    imageData.data[i + 0] = v;
    imageData.data[i + 1] = v - 5;
    imageData.data[i + 2] = v - 15;
    imageData.data[i + 3] = 255;
  }
  ctx.putImageData(imageData, 0, 0);

  // Hieroglyph-like strokes
  ctx.globalAlpha = 0.07;
  ctx.strokeStyle = '#302b24';
  for (let r = 0; r < 1200; r++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 10 + Math.random() * 30;
    const h = 4 + Math.random() * 10;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + h * (Math.random() > 0.5 ? 1 : -1));
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 2);
  return texture;
}

function createRadialAlphaTexture(size = 256): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context not available');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

export default function WorkshopScene() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0a0a0a, 0.035);

    const camera = new THREE.PerspectiveCamera(85, container.clientWidth / container.clientHeight, 0.1, 200);
    camera.position.set(0, 1.6, 8);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const resize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', resize);

    // Room (approx 10m x 20m x 8m)
    const stoneTex = createNoiseTexture(1024);
    const roomMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.95, metalness: 0.0, color: 0xd8cfbf, side: THREE.BackSide });
    const room = new THREE.Mesh(new THREE.BoxGeometry(10, 8, 20), roomMat);
    room.receiveShadow = true;
    scene.add(room);

    // Stone slab (table)
    const slabGeo = new THREE.BoxGeometry(3.2, 0.4, 1.2);
    const slabMat = new THREE.MeshStandardMaterial({ color: 0x9a8f7b, roughness: 0.9 });
    const slab = new THREE.Mesh(slabGeo, slabMat);
    slab.position.set(0, 0.6, 0);
    slab.castShadow = true;
    slab.receiveShadow = true;
    scene.add(slab);

    // Body silhouette
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.6, 8, 16), new THREE.MeshStandardMaterial({ color: 0x8c8273, roughness: 0.95 }));
    body.rotation.z = Math.PI / 2;
    body.position.set(0.2, 1.0, 0);
    body.castShadow = true;
    scene.add(body);

    // Priests silhouettes (simple stylized figures)
    const priestMat = new THREE.MeshStandardMaterial({ color: 0x3a352c, roughness: 0.8 });
    const makePriest = (x: number, z: number, facing: number) => {
      const group = new THREE.Group();
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.2, 12), priestMat);
      torso.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 16), priestMat);
      head.position.y = 0.8;
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 8), priestMat);
      arm.position.set(0.3, 0.3, 0);
      arm.rotation.z = Math.PI / 5;
      group.add(torso, head, arm);
      group.position.set(x, 1.2, z);
      group.lookAt(0, 1.0, 0);
      group.rotateY(facing);
      scene.add(group);
    };
    makePriest(-1.3, 0.9, 0.4);
    makePriest(1.4, -0.8, -0.2);
    makePriest(-2.0, -1.4, 0.6);

    // Torches (warm point lights with emissive quads)
    const torchTexture = createRadialAlphaTexture(256);
    const torchMaterial = new THREE.SpriteMaterial({ map: torchTexture, color: new THREE.Color(1.0, 0.65, 0.2), blending: THREE.AdditiveBlending, depthWrite: false });

    const torches: { light: THREE.PointLight; sprite: THREE.Sprite }[] = [];
    const torchPositions = [
      new THREE.Vector3(-3.8, 3.0, -4.5),
      new THREE.Vector3(3.8, 3.2, -1.0),
      new THREE.Vector3(0.0, 2.8, 4.5)
    ];
    torchPositions.forEach((p) => {
      const light = new THREE.PointLight(0xffa24a, 2.6, 18, 2.2);
      light.position.copy(p);
      light.castShadow = true;
      light.shadow.mapSize.set(1024, 1024);
      scene.add(light);
      const sprite = new THREE.Sprite(torchMaterial.clone());
      sprite.scale.set(0.8, 0.8, 0.8);
      sprite.position.copy(p);
      scene.add(sprite);
      torches.push({ light, sprite });
    });

    // Ambient low fill
    scene.add(new THREE.AmbientLight(0x1a140d, 0.2));

    // Smoke particles
    const smokeTexture = createRadialAlphaTexture(256);
    const smokeMat = new THREE.PointsMaterial({ size: 0.8, map: smokeTexture, transparent: true, depthWrite: false, opacity: 0.35, color: 0xbfb7ac, blending: THREE.NormalBlending });
    const smokeGeo = new THREE.BufferGeometry();
    const SMOKE_COUNT = 300;
    const positions = new Float32Array(SMOKE_COUNT * 3);
    const velocities = new Float32Array(SMOKE_COUNT);
    for (let i = 0; i < SMOKE_COUNT; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * 2.0; // around slab
      positions[i * 3 + 1] = 0.9 + Math.random() * 0.4;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 1.4;
      velocities[i] = 0.02 + Math.random() * 0.04;
    }
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const smoke = new THREE.Points(smokeGeo, smokeMat);
    scene.add(smoke);

    // Subtle dust layer in distance
    const dustGeo = new THREE.BufferGeometry();
    const DUST_COUNT = 600;
    const dustPositions = new Float32Array(DUST_COUNT * 3);
    for (let i = 0; i < DUST_COUNT; i++) {
      dustPositions[i * 3 + 0] = (Math.random() - 0.5) * 10;
      dustPositions[i * 3 + 1] = Math.random() * 6;
      dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 20;
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.03, color: 0x9f917e, transparent: true, opacity: 0.15 }));
    scene.add(dust);

    // Ground detail: scattered stones
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7b7264, roughness: 0.95 });
    const stoneGeo = new THREE.IcosahedronGeometry(0.06, 0);
    for (let i = 0; i < 120; i++) {
      const s = new THREE.Mesh(stoneGeo, stoneMat);
      s.position.set((Math.random() - 0.5) * 8.8, 0.2, (Math.random() - 0.5) * 18.5);
      s.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      s.castShadow = true;
      s.receiveShadow = true;
      scene.add(s);
    }

    // Cinematic slight camera drift
    let t = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const dt = clock.getDelta();
      t += dt;

      // Torch flicker and sprite pulsing
      torches.forEach(({ light, sprite }, idx) => {
        const base = idx === 0 ? 2.6 : idx === 1 ? 2.2 : 2.0;
        light.intensity = base + Math.sin(t * 12 + idx) * 0.25 + (Math.random() - 0.5) * 0.05;
        const s = 0.7 + Math.sin(t * 3 + idx) * 0.05;
        sprite.scale.setScalar(s);
      });

      // Smoke rise and gentle turbulence
      const pos = smoke.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < SMOKE_COUNT; i++) {
        const ix = i * 3;
        pos.array[ix + 1] += velocities[i] * dt * 60;
        pos.array[ix + 0] += (Math.sin(t * 0.6 + i * 0.2) * 0.003);
        pos.array[ix + 2] += (Math.cos(t * 0.5 + i * 0.3) * 0.003);
        if (pos.array[ix + 1] > 4.5) {
          pos.array[ix + 1] = 0.9 + Math.random() * 0.4;
          pos.array[ix + 0] = (Math.random() - 0.5) * 2.0;
          pos.array[ix + 2] = (Math.random() - 0.5) * 1.4;
        }
      }
      pos.needsUpdate = true;

      // Camera subtle drift and shake
      camera.position.x = Math.sin(t * 0.12) * 0.3;
      camera.position.y = 1.6 + Math.sin(t * 0.23) * 0.05;
      camera.position.z = 8 + Math.sin(t * 0.15) * 0.2;
      camera.lookAt(0, 1.0, 0);

      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };

    let raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      renderer.dispose();
      container.removeChild(renderer.domElement);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        if ((obj as THREE.Mesh).material) {
          const mat = (obj as THREE.Mesh).material as THREE.Material | THREE.Material[];
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat.dispose();
        }
      });
    };
  }, []);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}

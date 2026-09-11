import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { playClickSound } from '../../services/sound';

export default function CyberOrbCanvas({ className = "w-full h-full" }) {
  const mountRef = useRef(null);
  const [hoveredNode, setHoveredNode] = useState(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 480;
    const height = container.clientHeight || 450;

    const scene = new THREE.Scene();
    // Use wider perspective framing and generous camera distance so orbiting satellites never clip at any edge
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 1000);
    camera.position.set(0, 0, 6.4);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const createGlowTexture = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
      gradient.addColorStop(0.15, 'rgba(255, 107, 74, 0.95)');
      gradient.addColorStop(0.4, 'rgba(255, 225, 216, 0.5)');
      gradient.addColorStop(0.75, 'rgba(217, 79, 53, 0.15)');
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(canvas);
    };

    const glowTexture = createGlowTexture();

    // Particle Cloud
    const particleCount = 1600;
    const pGeometry = new THREE.BufferGeometry();
    const pPositions = new Float32Array(particleCount * 3);
    const pColors = new Float32Array(particleCount * 3);

    const c1 = new THREE.Color(0xff6b4a);
    const c2 = new THREE.Color(0xffe1d8);
    const c3 = new THREE.Color(0xd94f35);
    const c4 = new THREE.Color(0xf6f3ee);

    for (let i = 0; i < particleCount; i++) {
      const phi = Math.acos(1 - 2 * (i + 0.5) / particleCount);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const radius = 1.35 + (Math.sin(i * 0.1) * 0.1);

      const x = radius * Math.sin(phi) * Math.cos(theta);
      const y = radius * Math.sin(phi) * Math.sin(theta);
      const z = radius * Math.cos(phi);

      pPositions[i * 3] = x;
      pPositions[i * 3 + 1] = y;
      pPositions[i * 3 + 2] = z;

      const factor = (y + 1.35) / 2.7;
      const color = c1.clone().lerp(c2, factor).lerp(c3, Math.random() * 0.4);
      if (Math.random() > 0.85) color.lerp(c4, 0.6);

      pColors[i * 3] = color.r;
      pColors[i * 3 + 1] = color.g;
      pColors[i * 3 + 2] = color.b;
    }

    pGeometry.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    pGeometry.setAttribute('color', new THREE.BufferAttribute(pColors, 3));

    const pMaterial = new THREE.PointsMaterial({
      size: 0.075,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const particles = new THREE.Points(pGeometry, pMaterial);
    scene.add(particles);

    // Wireframe Outer Globe
    const globeGeo = new THREE.SphereGeometry(1.25, 24, 24);
    const globeMat = new THREE.MeshBasicMaterial({
      color: 0x5f5b55,
      wireframe: true,
      transparent: true,
      opacity: 0.2
    });
    const globe = new THREE.Mesh(globeGeo, globeMat);
    scene.add(globe);

    // Dynamic Orbital Torus Rings
    const ringGroup = new THREE.Group();
    const ringMatA = new THREE.MeshBasicMaterial({ color: 0xff6b4a, transparent: true, opacity: 0.55, wireframe: true });
    const ringGeoA = new THREE.TorusGeometry(1.85, 0.012, 16, 120);
    const ringA = new THREE.Mesh(ringGeoA, ringMatA);
    ringA.rotation.x = Math.PI / 2.8;
    ringGroup.add(ringA);

    const ringMatB = new THREE.MeshBasicMaterial({ color: 0xffe1d8, transparent: true, opacity: 0.4, wireframe: true });
    const ringGeoB = new THREE.TorusGeometry(2.05, 0.01, 16, 120);
    const ringB = new THREE.Mesh(ringGeoB, ringMatB);
    ringB.rotation.y = Math.PI / 3.2;
    ringGroup.add(ringB);

    scene.add(ringGroup);

    // Inner Glowing Core
    const coreGeo = new THREE.IcosahedronGeometry(0.72, 3);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xff6b4a,
      wireframe: true,
      transparent: true,
      opacity: 0.35
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    scene.add(core);

    // Proportional Orbiting Satellites with bounded trajectories
    const satellites = [
      { name: "Google", color: 0xd94f35, speed: 0.75, radius: 1.85, angle: 0, yOffset: 0.28 },
      { name: "Anthropic", color: 0xff6b4a, speed: 0.58, radius: 2.05, angle: 2.1, yOffset: -0.32 },
      { name: "Stripe", color: 0xffe1d8, speed: 0.68, radius: 1.75, angle: 4.2, yOffset: 0.38 },
      { name: "Microsoft", color: 0xd89b32, speed: 0.5, radius: 2.15, angle: 1.2, yOffset: -0.42 },
    ];

    const satGroup = new THREE.Group();
    const satMeshes = [];
    const laserLines = [];

    satellites.forEach((sat) => {
      const sGeo = new THREE.SphereGeometry(0.11, 16, 16);
      const sMat = new THREE.MeshBasicMaterial({ color: sat.color });
      const sMesh = new THREE.Mesh(sGeo, sMat);
      sMesh.userData = sat;
      satMeshes.push(sMesh);
      satGroup.add(sMesh);

      const glowSpriteMat = new THREE.SpriteMaterial({
        map: glowTexture,
        color: sat.color,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending
      });
      const glowSprite = new THREE.Sprite(glowSpriteMat);
      glowSprite.scale.set(0.48, 0.48, 1);
      sMesh.add(glowSprite);

      const lineGeo = new THREE.BufferGeometry();
      const linePositions = new Float32Array([0, 0, 0, 0, 0, 0]);
      lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
      const lineMat = new THREE.LineBasicMaterial({
        color: sat.color,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending
      });
      const line = new THREE.Line(lineGeo, lineMat);
      laserLines.push({ line, mesh: sMesh });
      scene.add(line);
    });

    scene.add(satGroup);

    let mouseX = 0;
    let mouseY = 0;
    let targetMouseX = 0;
    let targetMouseY = 0;

    const raycaster = new THREE.Raycaster();
    const mouseCoord = new THREE.Vector2(-999, -999);

    const onMouseMove = (e) => {
      const rect = container.getBoundingClientRect();
      const clientX = e.clientX - rect.left;
      const clientY = e.clientY - rect.top;

      targetMouseX = ((clientX / rect.width) - 0.5) * 2;
      targetMouseY = ((clientY / rect.height) - 0.5) * 2;

      mouseCoord.x = (clientX / rect.width) * 2 - 1;
      mouseCoord.y = -(clientY / rect.height) * 2 + 1;
    };

    const onClick = () => {
      playClickSound();
      for (let i = 0; i < particleCount; i++) {
        pPositions[i * 3] *= 1.15;
        pPositions[i * 3 + 1] *= 1.15;
        pPositions[i * 3 + 2] *= 1.15;
      }
      pGeometry.attributes.position.needsUpdate = true;
      setTimeout(() => {
        for (let i = 0; i < particleCount; i++) {
          const phi = Math.acos(1 - 2 * (i + 0.5) / particleCount);
          const theta = Math.PI * (1 + Math.sqrt(5)) * i;
          const radius = 1.35 + (Math.sin(i * 0.1) * 0.1);
          pPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
          pPositions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
          pPositions[i * 3 + 2] = radius * Math.cos(phi);
        }
        pGeometry.attributes.position.needsUpdate = true;
      }, 350);
    };

    container.addEventListener('mousemove', onMouseMove);
    container.addEventListener('click', onClick);

    let animId;
    const startTime = performance.now();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const time = (performance.now() - startTime) * 0.001;

      mouseX += (targetMouseX - mouseX) * 0.06;
      mouseY += (targetMouseY - mouseY) * 0.06;

      particles.rotation.y = time * 0.16 + mouseX * 0.4;
      particles.rotation.x = time * 0.08 - mouseY * 0.4;

      globe.rotation.y = -time * 0.1 + mouseX * 0.25;
      globe.rotation.x = time * 0.05;

      ringA.rotation.z = time * 0.3;
      ringA.rotation.y = time * 0.15 + mouseX * 0.35;

      ringB.rotation.x = time * 0.22;
      ringB.rotation.z = -time * 0.25 + mouseY * 0.35;

      const scale = 1 + Math.sin(time * 3) * 0.06;
      core.scale.set(scale, scale, scale);
      core.rotation.y = -time * 0.5;

      satMeshes.forEach((mesh, idx) => {
        const sat = mesh.userData;
        const currentAngle = sat.angle + time * sat.speed;
        const x = Math.cos(currentAngle) * sat.radius;
        const z = Math.sin(currentAngle) * sat.radius;
        const y = sat.yOffset + Math.sin(time * 2 + idx) * 0.18;

        mesh.position.set(x, y, z);

        const lineObj = laserLines[idx];
        if (lineObj) {
          const positions = lineObj.line.geometry.attributes.position.array;
          positions[3] = x;
          positions[4] = y;
          positions[5] = z;
          lineObj.line.geometry.attributes.position.needsUpdate = true;
        }
      });

      raycaster.setFromCamera(mouseCoord, camera);
      const intersects = raycaster.intersectObjects(satMeshes);
      if (intersects.length > 0) {
        const hovered = intersects[0].object.userData.name;
        setHoveredNode(hovered);
      } else {
        setHoveredNode(null);
      }

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!container || !renderer || !camera) return;
      const w = container.clientWidth || 450;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const resizeObserver = new ResizeObserver(() => {
      handleResize();
    });
    resizeObserver.observe(container);

    window.addEventListener('resize', handleResize);

    return () => {
      container.removeEventListener('mousemove', onMouseMove);
      container.removeEventListener('click', onClick);
      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
      cancelAnimationFrame(animId);
      if (container && renderer.domElement) {
        container.removeChild(renderer.domElement);
      }
      pGeometry.dispose();
      pMaterial.dispose();
      globeGeo.dispose();
      globeMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      glowTexture.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className={`relative flex items-center justify-center select-none cursor-pointer overflow-visible ${className}`}>
      <div ref={mountRef} className="w-full h-full absolute inset-0 overflow-visible" />
      {hoveredNode && (
        <div className="absolute top-2 px-3 py-1 rounded-full bg-charcoal-900/90 border border-coral-accent/50 shadow-lg text-coral-accent text-xs font-mono font-bold animate-pulse pointer-events-none z-30">
          🛰️ Active Node: {hoveredNode}
        </div>
      )}
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export default function HireLogix3DCanvas({ targetRole = 'Career Workspace', className = "fixed inset-0 w-full h-full" }) {
  const mountRef = useRef(null);
  const [hoveredNode, setHoveredNode] = useState(null);
  const hoveredNodeNameRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let width = window.innerWidth;
    let height = window.innerHeight;

    // Scene & Camera setup
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x111110, 0.05);

    const isMobileInitial = width < 768;
    const camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 1000);
    camera.position.set(0, 0, isMobileInitial ? 8.2 : 7.2);

    // High Performance WebGL Renderer with software-WebGL safeguard
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
    const gl = renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const glRenderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : "";
    const isSoftwareGl = /SwiftShader|llvmpipe|Software/i.test(glRenderer);

    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.top = '0';
    renderer.domElement.style.left = '0';
    renderer.domElement.style.width = '100vw';
    renderer.domElement.style.height = '100vh';
    container.appendChild(renderer.domElement);

    // Subtle Radial Glow Particle Texture (Reduced excessive glare)
    const createParticleTexture = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      gradient.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      gradient.addColorStop(0.2, 'rgba(255, 107, 74, 0.55)');
      gradient.addColorStop(0.5, 'rgba(255, 225, 216, 0.20)');
      gradient.addColorStop(0.8, 'rgba(217, 79, 53, 0.05)');
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(canvas);
    };

    const particleTexture = createParticleTexture();

    // 1. Deep Space Star Nebula Matrix (Reduced opacity & size to keep headline primary)
    const starCount = isMobileInitial ? 1200 : 2000;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);

    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 60;
      starPos[i * 3 + 1] = (Math.random() - 0.5) * 45;
      starPos[i * 3 + 2] = (Math.random() - 0.5) * 30 - 6;

      const c = Math.random() > 0.5 ? new THREE.Color(0xff6b4a) : new THREE.Color(0xffe1d8);
      if (Math.random() > 0.8) c.set(0xf6f3ee);

      starColors[i * 3] = c.r;
      starColors[i * 3 + 1] = c.g;
      starColors[i * 3 + 2] = c.b;
    }

    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));

    const starMat = new THREE.PointsMaterial({
      size: 0.055,
      map: particleTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // 2. Cyber Flow Wave (Shifted lower to ground plane so it never crowds text)
    const waveCountX = isMobileInitial ? 40 : 60;
    const waveCountZ = isMobileInitial ? 35 : 45;
    const waveTotal = waveCountX * waveCountZ;
    const waveGeo = new THREE.BufferGeometry();
    const wavePos = new Float32Array(waveTotal * 3);
    const waveColors = new Float32Array(waveTotal * 3);

    const c1 = new THREE.Color(0xff6b4a);
    const c2 = new THREE.Color(0xffe1d8);
    const c3 = new THREE.Color(0xd94f35);

    let wIdx = 0;
    for (let iz = 0; iz < waveCountZ; iz++) {
      for (let ix = 0; ix < waveCountX; ix++) {
        const x = (ix - waveCountX / 2) * 0.85;
        const z = (iz - waveCountZ / 2) * 0.70 - 2.5;
        const y = -3.2;

        wavePos[wIdx * 3] = x;
        wavePos[wIdx * 3 + 1] = y;
        wavePos[wIdx * 3 + 2] = z;

        const color = c1.clone().lerp(c2, ix / waveCountX).lerp(c3, iz / waveCountZ * 0.5);
        waveColors[wIdx * 3] = color.r;
        waveColors[wIdx * 3 + 1] = color.g;
        waveColors[wIdx * 3 + 2] = color.b;

        wIdx++;
      }
    }

    waveGeo.setAttribute('position', new THREE.BufferAttribute(wavePos, 3));
    waveGeo.setAttribute('color', new THREE.BufferAttribute(waveColors, 3));

    const waveMat = new THREE.PointsMaterial({
      size: 0.065,
      map: particleTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const waveGrid = new THREE.Points(waveGeo, waveMat);
    scene.add(waveGrid);

    // 3. Central Quantum Neural Vortex (Subtle, refined wireframe rings)
    const vortexGroup = new THREE.Group();
    if (isMobileInitial) {
      vortexGroup.scale.setScalar(0.68);
    }

    // Outer Torus Ring A (Delicate, thin wireframe)
    const torusGeo1 = new THREE.TorusGeometry(3.7, 0.009, 16, 160);
    const torusMat1 = new THREE.MeshBasicMaterial({ color: 0xff6b4a, wireframe: true, transparent: true, opacity: 0.22 });
    const torus1 = new THREE.Mesh(torusGeo1, torusMat1);
    torus1.rotation.x = Math.PI / 2.3;
    vortexGroup.add(torus1);

    // Outer Torus Ring B (Delicate, thin wireframe)
    const torusGeo2 = new THREE.TorusGeometry(4.4, 0.007, 16, 160);
    const torusMat2 = new THREE.MeshBasicMaterial({ color: 0xffe1d8, wireframe: true, transparent: true, opacity: 0.16 });
    const torus2 = new THREE.Mesh(torusGeo2, torusMat2);
    torus2.rotation.y = Math.PI / 3.0;
    vortexGroup.add(torus2);

    // Inner Core (Light holographic geometry, low opacity)
    const coreGeo = new THREE.IcosahedronGeometry(1.3, 2);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xff6b4a,
      wireframe: true,
      transparent: true,
      opacity: 0.09
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    vortexGroup.add(core);

    // 4. Orbiting Telemetry Satellites with Subtle Conduits (Expanded radius so center remains clear)
    const telemetryNodes = [
      { name: "HireLogix Aggregator", detail: "Multi-Source Opportunity Pipeline", color: 0xff6b4a, speed: 0.45, radius: 5.0, angle: 0, yOffset: 1.4 },
      { name: "Resume Intelligence Engine", detail: "Real-Time Competency Vectorizer", color: 0xffe1d8, speed: 0.35, radius: 5.6, angle: 1.8, yOffset: -1.4 },
      { name: "ATS Compatibility Analyzer", detail: "Keyword & Formatting Audit", color: 0xd94f35, speed: 0.40, radius: 4.8, angle: 3.4, yOffset: 1.6 },
      { name: `Career Pipeline: ${targetRole}`, detail: "Live Status Synchronization", color: 0xd89b32, speed: 0.30, radius: 5.8, angle: 4.9, yOffset: -1.2 }
    ];

    const satGroup = new THREE.Group();
    const satMeshes = [];
    const laserLines = [];

    telemetryNodes.forEach((node) => {
      const sGeo = new THREE.SphereGeometry(0.08, 16, 16);
      const sMat = new THREE.MeshBasicMaterial({ color: node.color });
      const sMesh = new THREE.Mesh(sGeo, sMat);
      sMesh.userData = node;
      satMeshes.push(sMesh);
      satGroup.add(sMesh);

      // Subtle Soft Halo
      const spriteMat = new THREE.SpriteMaterial({
        map: particleTexture,
        color: node.color,
        transparent: true,
        opacity: 0.40,
        blending: THREE.AdditiveBlending
      });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.scale.set(0.6, 0.6, 1);
      sMesh.add(sprite);

      // Connecting Laser Conduit Line (Soft, low opacity)
      const lineGeo = new THREE.BufferGeometry();
      const linePositions = new Float32Array([0, 0, 0, 0, 0, 0]);
      lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
      const lineMat = new THREE.LineBasicMaterial({
        color: node.color,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending
      });
      const line = new THREE.Line(lineGeo, lineMat);
      laserLines.push({ line, mesh: sMesh });
      scene.add(line);
    });

    vortexGroup.add(satGroup);
    scene.add(vortexGroup);

    // Mouse Tracking
    let mouseX = 0;
    let mouseY = 0;
    let targetMouseX = 0;
    let targetMouseY = 0;

    const raycaster = new THREE.Raycaster();
    const mouseCoord = new THREE.Vector2(-999, -999);

    const onMouseMove = (e) => {
      targetMouseX = ((e.clientX / window.innerWidth) - 0.5) * 2;
      targetMouseY = ((e.clientY / window.innerHeight) - 0.5) * 2;

      mouseCoord.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouseCoord.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };

    window.addEventListener('mousemove', onMouseMove);

    // Animation Loop (paced on software WebGL)
    let animId;
    let timerId = null;
    let disposed = false;
    const startTime = performance.now();

    const scheduleNext = () => {
      if (disposed) return;
      if (isSoftwareGl) {
        timerId = setTimeout(() => {
          animId = requestAnimationFrame(animate);
        }, 120);
      } else {
        animId = requestAnimationFrame(animate);
      }
    };

    const animate = () => {
      if (disposed) return;
      const time = (performance.now() - startTime) * 0.001;

      mouseX += (targetMouseX - mouseX) * 0.05;
      mouseY += (targetMouseY - mouseY) * 0.05;

      // Animate Fluid Wave Grid
      const positions = waveGrid.geometry.attributes.position.array;
      let idx = 0;
      for (let iz = 0; iz < waveCountZ; iz++) {
        for (let ix = 0; ix < waveCountX; ix++) {
          const x = (ix - waveCountX / 2) * 0.75;
          const z = (iz - waveCountZ / 2) * 0.65 - 2;
          positions[idx * 3 + 1] = -2.8 + Math.sin(x * 0.35 + time * 1.8) * Math.cos(z * 0.35 + time * 1.4) * 0.55;
          idx++;
        }
      }
      waveGrid.geometry.attributes.position.needsUpdate = true;

      // Rotate Vortex Group
      vortexGroup.rotation.y = time * 0.12 + mouseX * 0.45;
      vortexGroup.rotation.x = -time * 0.03 + mouseY * 0.3;

      torus1.rotation.z = time * 0.22;
      torus2.rotation.z = -time * 0.18;

      core.rotation.y = -time * 0.3;
      core.rotation.x = time * 0.2;

      stars.rotation.y = -time * 0.015;

      // Update Satellites
      satMeshes.forEach((mesh, index) => {
        const node = mesh.userData;
        const currentAngle = node.angle + time * node.speed;
        const x = Math.cos(currentAngle) * node.radius;
        const z = Math.sin(currentAngle) * node.radius;
        const y = node.yOffset + Math.sin(time * 2.2 + index) * 0.45;

        mesh.position.set(x, y, z);

        const lineObj = laserLines[index];
        if (lineObj) {
          const lPositions = lineObj.line.geometry.attributes.position.array;
          lPositions[3] = x;
          lPositions[4] = y;
          lPositions[5] = z;
          lineObj.line.geometry.attributes.position.needsUpdate = true;
        }
      });

      // Raycaster Hover (skip expensive per-frame raycast on software WebGL; only update React state on actual change)
      if (!isSoftwareGl) {
        raycaster.setFromCamera(mouseCoord, camera);
        const intersects = raycaster.intersectObjects(satMeshes);
        const nextHovered = intersects.length > 0 ? intersects[0].object.userData : null;
        const nextName = nextHovered ? nextHovered.name : null;
        if (hoveredNodeNameRef.current !== nextName) {
          hoveredNodeNameRef.current = nextName;
          setHoveredNode(nextHovered);
        }
      }

      renderer.render(scene, camera);
      scheduleNext();
    };

    animate();

    const handleResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const isMobile = width < 768;
      camera.aspect = width / height;
      camera.position.set(0, 0, isMobile ? 8.2 : 7.2);
      camera.updateProjectionMatrix();
      if (vortexGroup) {
        vortexGroup.scale.setScalar(isMobile ? 0.68 : 1.0);
      }
      renderer.setSize(width, height);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animId);
      if (timerId) clearTimeout(timerId);
      if (container && renderer.domElement) {
        container.removeChild(renderer.domElement);
      }
      starGeo.dispose();
      starMat.dispose();
      waveGeo.dispose();
      waveMat.dispose();
      torusGeo1.dispose();
      torusMat1.dispose();
      torusGeo2.dispose();
      torusMat2.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      particleTexture.dispose();
      renderer.dispose();
    };
  }, [targetRole]);

  return (
    <div className={`fixed inset-0 w-screen h-screen overflow-hidden pointer-events-none select-none ${className}`}>
      <div ref={mountRef} className="w-full h-full absolute inset-0 pointer-events-auto" />
      
      {/* Active Node Hover Badge */}
      {hoveredNode && (
        <div
          className="absolute top-6 left-1/2 transform -translate-x-1/2 px-4 py-2 rounded-2xl border border-coral-accent/60 shadow-2xl text-center pointer-events-none z-50"
          style={{ backgroundColor: 'rgba(18, 18, 22, 0.94)' }}
        >
          <div className="text-coral-accent text-xs font-mono font-bold flex items-center justify-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-coral-accent animate-ping" />
            <span>{hoveredNode.name}</span>
          </div>
          <div className="text-[11px] text-brand-secondary font-sans mt-0.5">
            {hoveredNode.detail}
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useRef } from 'react';
import { Color, DirectionalLight, Fog, HemisphereLight, PCFShadowMap, PerspectiveCamera, PointLight, Scene, Vector3, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildHall } from './buildHall.js';

const CAMERAS = {
  overview: { position: [18, 28, 40], target: [0, 0.8, -2.3] },
  gate: { position: [9.2, 8.5, 22.5], target: [0, 1.15, 11.45] },
  pond: { position: [9.6, 5.2, 8.9], target: [0, 0.95, 1.95] },
  hall: { position: [1.1, 5.7, 6.9], target: [0, 3.88, -5.35] },
};

const DAY = {
  sky: '#c1dbd2', horizon: '#b5cfc4', ambient: '#fff4da', ground: '#919b80',
  sun: '#fff0c9', sunlight: 2.45, fill: 1.9, lantern: 0.28,
};
const NIGHT = {
  sky: '#283b50', horizon: '#344b58', ambient: '#a5bed7', ground: '#70647a',
  sun: '#ffd9a7', sunlight: 1.15, fill: 1.18, lantern: 1.4,
};

export default function AncestralHallScene({ view, night, visible, onStatus }) {
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const onStatusRef = useRef(onStatus);
  onStatusRef.current = onStatus;

  useEffect(() => {
    const canvas = canvasRef.current;
    let renderer;
    try {
      renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
    } catch {
      onStatusRef.current('fallback');
      return;
    }
    const scene = new Scene();
    scene.background = new Color(DAY.sky);
    scene.fog = new Fog(DAY.horizon, 55, 108);
    const camera = new PerspectiveCamera(42, 1, 0.12, 130);
    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.minDistance = 5;
    controls.maxDistance = 76;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.rotateSpeed = 0.55;
    controls.zoomSpeed = 0.75;

    const ambient = new HemisphereLight(DAY.ambient, DAY.ground, DAY.fill);
    const sun = new DirectionalLight(DAY.sun, DAY.sunlight);
    sun.position.set(-8, 18, 11);
    const bounce = new DirectionalLight('#bedbd3', 0.55);
    bounce.position.set(12, 6, -6);
    scene.add(ambient, sun, bounce);
    const lanterns = buildHall(scene);
    const lanternLights = [[-3.71, 1.67, 7.02], [3.71, 1.67, 7.02], [-1.68, 1.67, -3.05], [1.68, 1.67, -3.05]].map((position) => {
      const light = new PointLight('#ff9b48', 0, 4.2);
      light.position.set(...position);
      scene.add(light);
      return light;
    });
    scene.traverse((object) => {
      if (!object.isMesh || !object.material.isMeshStandardMaterial) return;
      object.receiveShadow = true;
      object.castShadow = object.material !== lanterns;
    });
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, far: 65 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 0.035;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

    let renderFrame = 0;
    let moveFrame = 0;
    let lost = false;
    const draw = () => {
      if (lost || renderFrame) return;
      renderFrame = requestAnimationFrame(() => {
        renderFrame = 0;
        if (!lost) renderer.render(scene, camera);
      });
    };
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.fov = camera.aspect < 1.25 ? 54 : 42;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height, false);
      draw();
    };
    const stopMove = () => {
      cancelAnimationFrame(moveFrame);
      moveFrame = 0;
    };
    const focus = (name, animate) => {
      stopMove();
      const { position, target } = CAMERAS[name];
      const destination = new Vector3(...position);
      const center = new Vector3(...target);
      if (camera.aspect < 1.25) destination.sub(center).multiplyScalar(1.1).add(center);
      const from = camera.position.clone();
      const fromTarget = controls.target.clone();
      if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        camera.position.copy(destination);
        controls.target.copy(center);
        controls.update();
        draw();
        return;
      }
      const start = performance.now();
      const tick = (now) => {
        const progress = Math.min(1, (now - start) / 640);
        const eased = progress * progress * (3 - 2 * progress);
        camera.position.lerpVectors(from, destination, eased);
        controls.target.lerpVectors(fromTarget, center, eased);
        controls.update();
        draw();
        moveFrame = progress < 1 ? requestAnimationFrame(tick) : 0;
      };
      moveFrame = requestAnimationFrame(tick);
    };
    const setLighting = (isNight) => {
      const lighting = isNight ? NIGHT : DAY;
      scene.background.set(lighting.sky);
      scene.fog.color.set(lighting.horizon);
      ambient.color.set(lighting.ambient);
      ambient.groundColor.set(lighting.ground);
      ambient.intensity = lighting.fill;
      sun.color.set(lighting.sun);
      sun.intensity = lighting.sunlight;
      lanterns.emissiveIntensity = lighting.lantern;
      lanternLights.forEach((light) => { light.intensity = isNight ? 8 : 0; });
      draw();
    };
    const handleContextLoss = (event) => {
      event.preventDefault();
      lost = true;
      onStatusRef.current('fallback');
    };
    const handleContextRestored = () => {
      lost = false;
      renderer.shadowMap.needsUpdate = true;
      draw();
      onStatusRef.current('ready');
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    controls.addEventListener('change', draw);
    controls.addEventListener('start', stopMove);
    canvas.addEventListener('webglcontextlost', handleContextLoss);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);
    resize();
    focus('overview', false);
    sceneRef.current = { focus, setLighting, view: 'overview' };
    onStatusRef.current('ready');

    return () => {
      cancelAnimationFrame(renderFrame);
      stopMove();
      observer.disconnect();
      controls.dispose();
      canvas.removeEventListener('webglcontextlost', handleContextLoss);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      const resources = new Set();
      scene.traverse((object) => {
        if (object.isInstancedMesh) object.dispose();
        if (!object.isMesh) return;
        resources.add(object.geometry);
        resources.add(object.material);
        if (object.material.map) resources.add(object.material.map);
      });
      resources.forEach((resource) => resource.dispose());
      sun.shadow.dispose();
      renderer.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || scene.view === view) return;
    scene.focus(view, true);
    scene.view = view;
  }, [view]);

  useEffect(() => {
    sceneRef.current?.setLighting(night);
  }, [night]);

  return (
    <canvas
      ref={canvasRef}
      className={`absolute inset-0 block size-full cursor-grab active:cursor-grabbing ${visible ? '' : 'invisible'}`}
      aria-hidden="true"
    />
  );
}

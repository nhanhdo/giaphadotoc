import { useEffect, useRef } from 'react';
import { Player } from '@remotion/player';
import { Easing, interpolate, useCurrentFrame } from 'remotion';
import {
  CylinderGeometry, DirectionalLight, Group, HemisphereLight, IcosahedronGeometry,
  Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, TorusGeometry, Vector3, WebGLRenderer,
} from 'three';

const WIDTH = 560;
const HEIGHT = 340;
const FPS = 30;
const FRAMES = 96;

const branches = [
  { from: -1, at: [0, -1.25, 0] },
  { from: 0, at: [-0.08, -0.62, 0.06] },
  { from: 1, at: [0.06, 0.03, 0] },
  { from: 2, at: [-0.05, 0.8, -0.09] },
  { from: 3, at: [0.09, 1.46, -0.16] },
  { from: 1, at: [-0.73, -0.11, 0.1] },
  { from: 5, at: [-1.38, 0.45, 0.04] },
  { from: 5, at: [-1.19, 0.51, 0.65] },
  { from: 2, at: [0.76, 0.34, 0.27] },
  { from: 8, at: [1.35, 0.95, 0.26] },
  { from: 8, at: [1.27, 0.49, 0.89] },
  { from: 3, at: [-0.66, 0.92, -0.47] },
  { from: 11, at: [-1.09, 1.42, -0.71] },
  { from: 3, at: [0.57, 1.0, -0.65] },
  { from: 13, at: [1.02, 1.43, -0.98] },
];

function createSculpture(scene) {
  const sculpture = new Group();
  scene.add(sculpture);
  const brass = new MeshStandardMaterial({ color: '#c89a56', metalness: 0.44, roughness: 0.32 });
  const jade = new MeshStandardMaterial({ color: '#7f9b68', metalness: 0.16, roughness: 0.43 });
  const gold = new MeshStandardMaterial({ color: '#e8bf76', metalness: 0.22, roughness: 0.27 });
  const stone = new MeshStandardMaterial({ color: '#294739', roughness: 0.58 });
  const points = branches.map(({ at }) => new Vector3(...at));
  const joint = new IcosahedronGeometry(1, 1);
  const stem = new CylinderGeometry(0.58, 1, 1, 10);
  const tiers = [];

  branches.forEach(({ from }, i) => {
    const tier = from < 0 ? 0 : tiers[from] + 1;
    tiers.push(tier);
    const group = new Group();
    sculpture.add(group);
    const point = points[i];
    const start = from < 0 ? point : points[from];
    group.position.copy(start);
    const tip = !branches.some((branch) => branch.from === i);
    const bud = new Mesh(joint, tip && i % 3 !== 0 ? jade : gold);
    bud.position.copy(point).sub(start);
    bud.scale.set(tip ? 0.115 : 0.072, tip ? 0.16 : 0.072, tip ? 0.1 : 0.072);
    bud.rotation.z = point.x * -0.55;
    group.add(bud);

    if (from >= 0) {
      const direction = point.clone().sub(start);
      const rod = new Mesh(stem, brass);
      const radius = i < 5 ? 0.072 - tier * 0.009 : 0.033;
      rod.position.copy(direction).multiplyScalar(0.5);
      rod.scale.set(radius, direction.length(), radius);
      rod.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), direction.normalize());
      group.add(rod);
    }
    group.userData.tier = tier;
  });

  const stage = new Mesh(new CylinderGeometry(1.34, 1.4, 0.21, 60), stone);
  stage.position.y = -1.37;
  scene.add(stage);
  for (const radius of [1.23, 1.33, 1.59]) {
    const ring = new Mesh(new TorusGeometry(radius, 0.012, 8, 72), brass);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = radius > 1.4 ? -1.48 : -1.26;
    scene.add(ring);
  }
  return sculpture;
}

function SculptureFilm({ onReady }) {
  const canvasRef = useRef(null);
  const artwork = useRef(null);
  const frame = useCurrentFrame();

  useEffect(() => {
    const canvas = canvasRef.current;
    let renderer;
    try {
      renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(WIDTH, HEIGHT, false);
    const scene = new Scene();
    const camera = new PerspectiveCamera(36, WIDTH / HEIGHT, 0.1, 40);
    camera.position.set(0.32, 1.48, 6.0);
    camera.lookAt(0, 0.02, 0);
    const sunlight = new DirectionalLight('#ffdb9d', 3);
    sunlight.position.set(3, 5, 4);
    const rim = new DirectionalLight('#b2d8bf', 1.7);
    rim.position.set(-4, 3, -3);
    scene.add(new HemisphereLight('#f4e7c9', '#2c4837', 2.2), sunlight, rim);
    artwork.current = { renderer, scene, camera, sculpture: createSculpture(scene) };
    const lost = () => onReady(false);
    canvas.addEventListener('webglcontextlost', lost);
    onReady(true);

    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      artwork.current = null;
      const resources = new Set();
      scene.traverse((object) => {
        if (object.isMesh) {
          resources.add(object.geometry);
          resources.add(object.material);
        }
      });
      resources.forEach((resource) => resource.dispose());
      renderer.dispose();
    };
  }, [onReady]);

  useEffect(() => {
    if (!artwork.current) return;
    const { sculpture, renderer, scene, camera } = artwork.current;
    sculpture.rotation.y = interpolate(frame, [0, FRAMES - 1], [-0.85, 0.29], { easing: Easing.out(Easing.cubic) });
    for (const group of sculpture.children) {
      const start = group.userData.tier * 9;
      const progress = interpolate(frame, [start, start + 18], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.out(Easing.cubic),
      });
      group.visible = progress > 0;
      group.scale.setScalar(progress);
    }
    if (!renderer.getContext().isContextLost()) renderer.render(scene, camera);
  }, [frame]);

  return <canvas ref={canvasRef} style={{ width: WIDTH, height: HEIGHT, display: 'block' }} />;
}

export default function DashboardFilm({ onReady, playback }) {
  const player = useRef(null);
  useEffect(() => {
    if (!playback) return;
    player.current?.seekTo(0);
    player.current?.play();
  }, [playback]);

  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true" inert>
      <Player
        ref={player}
        component={SculptureFilm}
        inputProps={{ onReady }}
        durationInFrames={FRAMES}
        compositionWidth={WIDTH}
        compositionHeight={HEIGHT}
        fps={FPS}
        autoPlay
        initialFrame={0}
        style={{ width: '100%', height: '100%' }}
      />
    </div>
  );
}

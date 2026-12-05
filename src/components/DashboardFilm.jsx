import { useEffect, useRef } from 'react';
import { Player } from '@remotion/player';
import { Easing, interpolate, useCurrentFrame } from 'remotion';
import { DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { bloomMaiTree, createMaiTree } from './MaiTree.js';

const WIDTH = 560;
const HEIGHT = 340;
const FPS = 30;
const FRAMES = 96;

function MaiFilm({ onReady }) {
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
    camera.position.set(0.10, 0.72, 6.65);
    camera.lookAt(0, 0.03, 0);
    const sunlight = new DirectionalLight('#fff0c6', 2.4);
    sunlight.position.set(3, 5, 4);
    const rim = new DirectionalLight('#d9ead9', 1.2);
    rim.position.set(-4, 3, -3);
    scene.add(new HemisphereLight('#fff2ca', '#776c45', 1.7), sunlight, rim);
    artwork.current = { renderer, scene, camera, mai: createMaiTree(scene) };
    const lost = () => onReady(false);
    canvas.addEventListener('webglcontextlost', lost);
    onReady(true);

    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      artwork.current = null;
      const resources = new Set();
      scene.traverse((object) => {
        if (object.isInstancedMesh) object.dispose();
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
    const { mai, renderer, scene, camera } = artwork.current;
    const tree = bloomMaiTree(mai, frame);
    tree.rotation.y = interpolate(frame, [0, FRAMES - 1], [-0.36, 0.11], {
      easing: Easing.inOut(Easing.cubic),
    });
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
        component={MaiFilm}
        inputProps={{ onReady }}
        durationInFrames={FRAMES}
        compositionWidth={WIDTH}
        compositionHeight={HEIGHT}
        fps={FPS}
        autoPlay
        initiallyMuted
        moveToBeginningWhenEnded={false}
        initialFrame={0}
        style={{ width: '100%', height: '100%' }}
      />
    </div>
  );
}

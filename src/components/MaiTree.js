import {
  CatmullRomCurve3, Color, CylinderGeometry, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedMesh, Mesh,
  MeshStandardMaterial, Object3D, SphereGeometry, TubeGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const trunk = [
  [0.08, -1.43, 0], [-0.20, -1.05, 0.04], [0.12, -0.55, 0.02],
  [0.19, -0.02, -0.06], [-0.03, 0.49, -0.1], [0.16, 0.98, -0.09],
  [0.04, 1.37, -0.09], [0.15, 1.61, -0.15],
];

const tiers = [
  { y: -0.98, width: 1.48, angles: [0.16, 3.26, 1.72, 5.28] },
  { y: -0.49, width: 1.69, angles: [0.04, 2.86, 4.80] },
  { y: 0.02, width: 1.39, angles: [0.36, 3.13, 1.92, 5.04] },
  { y: 0.53, width: 1.14, angles: [-0.10, 3.34, 1.25] },
  { y: 0.98, width: 0.85, angles: [0.25, 3.1, 4.78] },
  { y: 1.36, width: 0.50, angles: [0.12, 2.92, 4.67] },
];

function seededRandom() {
  let seed = 275;
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function barkTube(curve, startWidth, endWidth, segments = 12) {
  const sides = 9;
  const tube = new TubeGeometry(curve, segments, 1, sides, false);
  const positions = tube.attributes.position;
  const colors = [];
  const point = new Vector3();
  const bark = new Color();
  for (let ring = 0; ring <= segments; ring++) {
    const t = ring / segments;
    const center = curve.getPointAt(t);
    for (let side = 0; side <= sides; side++) {
      const i = ring * (sides + 1) + side;
      const grain = Math.cos((side % sides) * 2.4 + t * 1.7);
      const radius = (startWidth + (endWidth - startWidth) * t) * (1 + 0.10 * grain);
      point.fromBufferAttribute(positions, i).sub(center).multiplyScalar(radius).add(center);
      positions.setXYZ(i, point.x, point.y, point.z);
      bark.set('#583921').multiplyScalar(0.81 + 0.16 * grain + 0.07 * Math.sin(t * 16 + side));
      colors.push(bark.r, bark.g, bark.b);
    }
  }
  tube.setAttribute('color', new Float32BufferAttribute(colors, 3));
  tube.computeVertexNormals();
  return tube;
}

function flowerParts() {
  const petals = [];
  const stamens = [new SphereGeometry(0.022, 8, 5).scale(1, 1, 0.52).translate(0, 0, 0.014)];
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 2 / 5;
    petals.push(new SphereGeometry(1, 10, 6).scale(0.037, 0.049, 0.012)
      .rotateX(0.26).translate(0, 0.047, 0.008).rotateZ(angle));
  }
  for (let i = 0; i < 7; i++) {
    const angle = i * Math.PI * 2 / 7;
    stamens.push(new SphereGeometry(0.006, 5, 4).translate(0, 0.027, 0.026).rotateZ(angle));
  }
  const blossom = mergeGeometries(petals);
  const center = mergeGeometries(stamens);
  [...petals, ...stamens].forEach((geometry) => geometry.dispose());
  return { blossom, center };
}

export function createMaiTree(scene, { fullCrown = false } = {}) {
  const tree = new Group();
  scene.add(tree);
  const random = seededRandom();
  const wood = new MeshStandardMaterial({ vertexColors: true, roughness: 0.94 });
  const trunkPath = new CatmullRomCurve3(trunk.map((point) => new Vector3(...point)));
  const barkSections = [barkTube(trunkPath, 0.20, 0.026, 37)];
  const flowers = [];

  const addBranch = (points, width, endWidth, segments) => {
    const path = new CatmullRomCurve3(points);
    barkSections.push(barkTube(path, width, endWidth, segments));
    return path;
  };
  const trunkAt = (y) => {
    const upper = trunk.findIndex((point) => point[1] > y);
    const from = new Vector3(...trunk[upper - 1]);
    const to = new Vector3(...trunk[upper]);
    return from.lerp(to, (y - from.y) / (to.y - from.y));
  };
  const addFlower = (position, delay, sizeMultiplier = 1) => {
    position.x += (random() - 0.5) * 0.13;
    position.y += (random() - 0.33) * 0.14;
    position.z += (random() - 0.5) * 0.17;
    const pose = new Object3D();
    pose.position.copy(position);
    pose.rotation.set(-0.35 + (random() - 0.5) * 1.95, (random() - 0.5) * 2.2, random() * Math.PI);
    flowers.push({ pose, size: (0.60 + random() * 0.61) * sizeMultiplier, delay: delay + Math.floor(random() * 22) });
  };

  tiers.forEach(({ y, width, angles }, tier) => {
    angles.forEach((angle, branchIndex) => {
      const root = trunkAt(y + branchIndex * 0.037);
      const direction = new Vector3(Math.cos(angle), 0, Math.sin(angle));
      const sideways = new Vector3(-direction.z, 0, direction.x);
      const length = width * (0.78 + random() * 0.24) * (branchIndex > 1 ? 0.75 : 1);
      const end = root.clone().addScaledVector(direction, length).add(new Vector3(0, 0.19 + random() * 0.19, 0));
      const bend = root.clone().lerp(end, 0.58).addScaledVector(sideways, 0.10).add(new Vector3(0, -0.12, 0));
      const branch = addBranch([root, bend, end], 0.078 - tier * 0.008, 0.013, 12);

      for (let twigIndex = 0; twigIndex < 5; twigIndex++) {
        const twigStart = branch.getPoint(0.44 + twigIndex * 0.13);
        const twigEnd = twigStart.clone()
          .addScaledVector(sideways, (twigIndex % 2 ? -1 : 1) * (0.13 + random() * 0.23))
          .addScaledVector(direction, 0.16 + random() * 0.16);
        twigEnd.y += 0.10 + random() * 0.19;
        const twigBend = twigStart.clone().lerp(twigEnd, 0.57);
        twigBend.y -= 0.024;
        const twig = addBranch([twigStart, twigBend, twigEnd], 0.014, 0.003, 5);

        for (let i = 0; i < 6; i++) {
          addFlower(twig.getPoint(0.30 + i * 0.135), tier * 5);
        }
      }
    });
  });

  if (fullCrown) {
    const crown = new Vector3(...trunk.at(-1));
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4 + (random() - 0.5) * 0.34;
      const spread = 0.22 + random() * 0.31;
      const tip = crown.clone().add(new Vector3(
        Math.cos(angle) * spread, 0.32 - spread * 0.48 + random() * 0.11, Math.sin(angle) * spread,
      ));
      const start = trunkAt(1.36 + (i % 3) * 0.07);
      const bend = start.clone().lerp(tip, 0.53);
      bend.y += 0.06;
      const twig = addBranch([start, bend, tip], 0.016, 0.003, 6);
      for (let flower = 0; flower < 9; flower++) addFlower(twig.getPoint(0.34 + flower * 0.082), 27, 0.87);
    }
  }

  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 2 / 5 + 0.25;
    addBranch([
      new Vector3(0.08, -1.35, 0),
      new Vector3(Math.cos(angle) * 0.30, -1.45, Math.sin(angle) * 0.28),
      new Vector3(Math.cos(angle) * 0.64, -1.49, Math.sin(angle) * 0.53),
    ], 0.089, 0.013, 10);
  }
  tree.add(new Mesh(mergeGeometries(barkSections), wood));
  barkSections.forEach((geometry) => geometry.dispose());

  const pot = new MeshStandardMaterial({ color: '#236658', roughness: 0.61 });
  const soil = new MeshStandardMaterial({ color: '#4b492c', roughness: 1 });
  const bowl = new Mesh(new CylinderGeometry(0.83, 0.60, 0.25, 40), pot);
  bowl.position.y = -1.63;
  scene.add(bowl);
  const earth = new Mesh(new CylinderGeometry(0.77, 0.77, 0.025, 40), soil);
  earth.position.y = -1.498;
  scene.add(earth);

  const { blossom, center } = flowerParts();
  const petals = new InstancedMesh(blossom, new MeshStandardMaterial({
    color: '#ffffff', roughness: 0.62, emissive: '#a86500', emissiveIntensity: 0.18,
  }), flowers.length);
  const hearts = new InstancedMesh(center, new MeshStandardMaterial({
    color: '#e78e22', roughness: 0.72, emissive: '#672400', emissiveIntensity: 0.15,
  }), flowers.length);
  const palette = ['#ffe671', '#ffd64d', '#ffdf58', '#fff29a', '#f6bd28'].map((value) => new Color(value));
  petals.instanceMatrix.setUsage(DynamicDrawUsage);
  hearts.instanceMatrix.setUsage(DynamicDrawUsage);
  petals.frustumCulled = false;
  hearts.frustumCulled = false;
  flowers.forEach((_, i) => petals.setColorAt(i, palette[Math.floor(random() * palette.length)]));
  tree.add(petals, hearts);
  return { tree, flowers, petals, hearts };
}

export function bloomMaiTree({ tree, flowers, petals, hearts }, frame) {
  for (let i = 0; i < flowers.length; i++) {
    const { pose, size, delay } = flowers[i];
    const progress = Math.min(1, Math.max(0, (frame - delay) / 23));
    pose.scale.setScalar(Math.max(0.0001, size * (1 - (1 - progress) ** 3)));
    pose.updateMatrix();
    petals.setMatrixAt(i, pose.matrix);
    hearts.setMatrixAt(i, pose.matrix);
  }
  petals.instanceMatrix.needsUpdate = true;
  hearts.instanceMatrix.needsUpdate = true;
  return tree;
}

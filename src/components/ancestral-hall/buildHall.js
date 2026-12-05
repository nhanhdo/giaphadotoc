import {
  BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry,
  DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  SphereGeometry, SRGBColorSpace, TubeGeometry, Vector3,
} from 'three';
import { bloomMaiTree, createMaiTree } from '../MaiTree.js';

const palette = {
  plaster: '#eddfb8', wood: '#732b21', red: '#9e3a28', gold: '#dcab55', stone: '#aaa48d',
  pale: '#ded1ae', gravel: '#b6ad91', grass: '#71805c', shadow: '#492b22', door: '#542e23',
  lantern: '#e45529', trim: '#52261d', soil: '#6a573d', green: '#42664c',
};

export function buildHall(scene) {
  const batches = new Map();
  const cube = new BoxGeometry(1, 1, 1);
  const sphere = new SphereGeometry(1, 10, 6);
  const column = new CylinderGeometry(0.92, 1, 1, 12);
  const pose = new Object3D();
  const roofMaterial = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.93 });
  const lights = new MeshStandardMaterial({ color: palette.lantern, emissive: '#f97626', emissiveIntensity: 0.2 });

  function piece(geometry, color, x, y, z, w, h, d, tilt = 0, yaw = 0) {
    const key = geometry.uuid + color;
    if (!batches.has(key)) batches.set(key, { geometry, color, matrices: [] });
    pose.position.set(x, y, z);
    pose.scale.set(w, h, d);
    pose.rotation.set(tilt, yaw, 0);
    pose.updateMatrix();
    batches.get(key).matrices.push(pose.matrix.clone());
  }

  const box = (color, ...args) => piece(cube, color, ...args);
  const ball = (color, ...args) => piece(sphere, color, ...args);
  const cylinder = (color, ...args) => piece(column, color, ...args);

  function tiledRoof(x, y, z, width, depth, rise, hue = '#a7442c') {
    const positions = [];
    const colors = [];
    const paint = new Color(hue);
    const tile = new Color();
    const columns = Math.ceil(width / 0.27);
    const rows = Math.ceil(depth / 0.26);
    const sample = (u, v, ridge = 0) => {
      const side = Math.abs(v * 2 - 1);
      const hips = Math.max(0, (Math.abs(2 * u - 1) - 0.65) / 0.35);
      return new Vector3(
        x + (u - 0.5) * width * (0.88 + 0.12 * side),
        y + rise * (1 - side) ** 1.33 + hips ** 2 * (0.08 + side * 0.38) + ridge,
        z + (v - 0.5) * depth,
      );
    };

    for (let i = 0; i < columns; i++) {
      for (let j = 0; j < rows; j++) {
        const shade = 0.84 + 0.22 * ((i * 17 + j * 31) % 13) / 12;
        for (let half = 0; half < 2; half++) {
          const u = (i + half / 2) / columns;
          const next = u + 0.5 / columns;
          const v = j / rows;
          const end = (j + 1) / rows;
          const a = sample(u, v, half ? 0.035 : 0);
          const b = sample(next, v, half ? 0 : 0.035);
          const c = sample(u, end, half ? 0.035 : 0);
          const d = sample(next, end, half ? 0 : 0.035);
          for (const point of [a, c, b, b, c, d]) {
            positions.push(point.x, point.y, point.z);
            tile.copy(paint).multiplyScalar(shade);
            colors.push(tile.r, tile.g, tile.b);
          }
        }
      }
    }
    const mesh = new BufferGeometry();
    mesh.setAttribute('position', new Float32BufferAttribute(positions, 3));
    mesh.setAttribute('color', new Float32BufferAttribute(colors, 3));
    mesh.computeVertexNormals();
    scene.add(new Mesh(mesh, roofMaterial));

    function ridgeLine(points, color, radius) {
      const path = new CatmullRomCurve3(points);
      const ridge = new Mesh(
        new TubeGeometry(path, 20, radius, 5, false),
        new MeshStandardMaterial({ color }),
      );
      scene.add(ridge);
    }

    for (const edge of [0, 1]) {
      ridgeLine(Array.from({ length: 11 }, (_, i) => sample(i / 10, edge, 0.03)), palette.trim, 0.065);
      ridgeLine(Array.from({ length: 11 }, (_, i) => sample(i / 10, edge, 0.08)), palette.gold, 0.022);
      ridgeLine(Array.from({ length: 9 }, (_, i) => sample(edge, i / 8, 0.035)), palette.gold, 0.04);
    }
    ridgeLine(Array.from({ length: 9 }, (_, i) => sample(i / 8, 0.5, 0.10)), hue, 0.11);
    for (const side of [0, 1]) {
      const tip = sample(side, 0.5, 0.21);
      ball(palette.gold, tip.x, tip.y, tip.z, 0.11, 0.13, 0.11);
    }
  }

  function sign(text, x, y, z, width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 160;
    const context = canvas.getContext('2d');
    context.fillStyle = '#542317';
    context.fillRect(0, 0, 768, 160);
    context.strokeStyle = '#e7b767';
    context.lineWidth = 6;
    context.strokeRect(12, 12, 744, 136);
    context.fillStyle = '#ffdc8e';
    context.font = 'bold 60px Georgia, serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, 384, 79, 695);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    const label = new Mesh(new BoxGeometry(width, height, 0.055), new MeshBasicMaterial({ map: texture }));
    label.position.set(x, y, z);
    scene.add(label);
  }

  function paving(x, z, width, depth, step, baseY = 0.04) {
    const across = Math.round(width / step);
    const along = Math.round(depth / step);
    for (let i = 0; i < across; i++) {
      for (let j = 0; j < along; j++) {
        const color = ['#d8c9a7', '#e1d3b2', '#cfbf9e', '#dacbab'][(i * 13 + j * 7 + i * j) % 4];
        box(color, x + (i + 0.5) * width / across - width / 2, baseY,
          z + (j + 0.5) * depth / along - depth / 2, width / across - 0.023, 0.08, depth / along - 0.023);
      }
    }
  }

  box(palette.grass, 0, -0.25, -0.8, 30, 0.42, 26);
  box(palette.soil, 0, -0.53, -0.8, 30.4, 0.23, 26.4);
  paving(0, -5.55, 20, 9.1, 0.82);
  paving(0, 8.50, 10.8, 4.4, 0.72);
  paving(-9.1, 3.15, 2.1, 7.4, 0.68);
  paving(9.1, 3.15, 2.1, 7.4, 0.68);
  box('#52938c', 0, -0.01, 2.8, 16.4, 0.13, 6.25);
  box('#498780', 0, 0.001, 2.8, 15.6, 0.12, 5.86);
  for (const x of [-8.2, 8.2]) box(palette.stone, x, 0.14, 2.8, 0.26, 0.31, 6.45);
  for (const z of [-0.35, 5.95]) box(palette.stone, 0, 0.14, z, 16.55, 0.31, 0.24);
  for (let i = 0; i < 49; i++) {
    const x = ((i * 73) % 151) / 10 - 7.5;
    const z = ((i * 29) % 53) / 10 + 0.25;
    if (Math.abs(x) < 1.45) continue;
    const size = 0.18 + ((i * 11) % 6) * 0.035;
    ball(i % 4 ? '#789149' : '#52733d', x, 0.077, z, size, 0.02, size * 0.8);
    if (i % 3 === 0) {
      for (let petal = 0; petal < 5; petal++) {
        const a = petal * 2 * Math.PI / 5;
        ball(petal % 2 ? '#e6a8a0' : '#f4cbba', x + 0.10 * Math.cos(a), 0.125, z + 0.10 * Math.sin(a), 0.10, 0.058, 0.085);
      }
      ball('#eed07b', x, 0.168, z, 0.052, 0.035, 0.052);
    }
  }
  for (let i = 0; i < 42; i++) {
    const x = ((i * 191) % 155) / 10 - 7.7;
    const z = ((i * 19) % 54) / 10 + 0.12;
    box('#69a29a', x, 0.06, z, 0.4 + (i % 6) * 0.28, 0.004, 0.026);
  }

  const bridgeHeight = (z) => 0.13 + 0.72 * (1 - ((z - 2.8) / 3.18) ** 2);
  for (let i = 0; i < 24; i++) {
    const z = (i + 0.5) * 6.3 / 24 - 0.35;
    const y = bridgeHeight(z);
    const slope = (bridgeHeight(z + 0.1) - bridgeHeight(z - 0.1)) / 0.2;
    box(i % 2 ? '#a46d42' : '#ac7749', 0, y, z, 2.48, 0.13, 0.273, -Math.atan(slope));
    for (const x of [-1.17, 1.17]) {
      box(palette.red, x, y + 0.60, z, 0.09, 0.09, 0.30, -Math.atan(slope));
      box(palette.wood, x, y + 0.36, z, 0.06, 0.06, 0.30, -Math.atan(slope));
      if (i % 3 === 0) box(palette.wood, x, y + 0.32, z, 0.13, 0.71, 0.13);
    }
  }

  const hallZ = -6.5;
  for (let step = 0; step < 3; step++) {
    box(step ? palette.stone : palette.pale, 0, 0.14 + step * 0.19,
      hallZ - step * 0.14, 12.7 - step * 0.51, 0.29, 5.65 - step * 0.53);
  }
  box(palette.shadow, 0, 0.69, hallZ, 11.4, 0.18, 4.35);
  box(palette.plaster, 0, 2.02, -7.70, 10.7, 2.65, 0.38);
  for (const x of [-5.12, 5.12]) box(palette.plaster, x, 1.98, -6.54, 0.39, 2.62, 2.53);
  for (let bay = -1; bay <= 1; bay++) {
    const x = bay * 3.39;
    box(palette.wood, x, 1.94, -6.20, 3.02, 2.37, 0.16);
    for (let slat = -4; slat <= 4; slat++) {
      box(slat % 2 ? '#6d3727' : palette.door, x + slat * 0.3, 1.87, -6.07, 0.274, 2.04, 0.07);
    }
    for (const z of [-4.72, -7.93]) {
      if (bay === 1) {
        cylinder(palette.pale, 5.08, 0.86, z, 0.29, 0.22, 0.29);
        cylinder(palette.wood, 5.08, 2.14, z, 0.19, 2.58, 0.19);
      }
      cylinder(palette.pale, x - 1.69, 0.86, z, 0.29, 0.22, 0.29);
      cylinder(palette.wood, x - 1.69, 2.14, z, 0.19, 2.58, 0.19);
    }
    box(palette.gold, x, 2.97, -4.69, 2.79, 0.082, 0.14);
  }
  box(palette.wood, 0, 3.39, -4.79, 11.1, 0.38, 0.42);
  box(palette.wood, 0, 3.39, -7.83, 11.1, 0.38, 0.42);
  for (const x of [-5.0, 5.0]) box(palette.wood, x, 3.49, hallZ, 0.36, 0.27, 3.05);
  tiledRoof(0, 3.52, hallZ, 12.35, 5.5, 1.43);
  box(palette.red, 0, 4.46, hallZ, 7.7, 0.46, 1.81);
  tiledRoof(0, 4.79, hallZ, 8.7, 3.1, 0.83, '#ad4830');
  sign('ĐỖ TỘC TỪ ĐƯỜNG', 0, 3.12, -4.48, 3.96, 0.58);

  for (const side of [-1, 1]) {
    const x = side * 7.49;
    box(palette.pale, x, 0.24, -6.78, 2.58, 0.48, 2.9);
    for (const dx of [-0.98, 0.98]) {
      for (const z of [-7.78, -5.88]) cylinder(palette.wood, x + dx, 1.41, z, 0.13, 1.98, 0.13);
    }
    tiledRoof(x, 2.39, -6.78, 3, 2.76, 0.82);
    for (let i = 0; i < 7; i++) {
      const z = -9.65 + i * 1.49;
      box(palette.plaster, side * 10.2, 0.34, z + 0.55, 0.33, 0.67, 1.45);
      box(palette.red, side * 10.2, 0.72, z + 0.55, 0.46, 0.10, 1.46);
      box(palette.stone, side * 10.2, 0.51, z, 0.48, 1.02, 0.34);
    }
  }

  const gateZ = 7.25;
  for (const x of [-3.24, -1.40, 1.40, 3.24]) {
    box(palette.stone, x, 0.21, gateZ, 0.58, 0.39, 0.56);
    box(palette.plaster, x, 1.08, gateZ, 0.38, 1.63, 0.4);
    box(palette.red, x, 1.89, gateZ, 0.48, 0.18, 0.47);
  }
  for (const x of [-2.32, 2.32]) {
    box(palette.wood, x, 1.96, gateZ, 2.32, 0.21, 0.52);
    tiledRoof(x, 2.08, gateZ, 2.50, 1.20, 0.52);
  }
  box(palette.wood, 0, 2.30, gateZ, 3.29, 0.24, 0.67);
  tiledRoof(0, 2.44, gateZ, 3.67, 1.53, 0.76);
  sign('ĐỖ TỘC', 0, 2.12, gateZ + 0.42, 1.74, 0.40);

  for (const side of [-1, 1]) {
    for (const z of [7.02, 5.8, -0.97, -3.05]) {
      const x = side * (z > 6 ? 4.09 : 2.06);
      cylinder(palette.stone, x, 0.20, z, 0.22, 0.4, 0.22);
      cylinder(palette.wood, x, 1.04, z, 0.075, 1.78, 0.075);
      box(palette.wood, x - side * 0.20, 1.91, z, 0.48, 0.085, 0.085);
      ball('lamp', x - side * 0.38, 1.67, z, 0.16, 0.20, 0.16);
      cylinder(palette.gold, x - side * 0.38, 1.48, z, 0.045, 0.08, 0.045);
    }

    const planter = new Group();
    planter.position.set(5.33 * side, 2.37, -0.83);
    planter.scale.setScalar(1.35);
    planter.rotation.y = side * 0.4;
    scene.add(planter);
    bloomMaiTree(createMaiTree(planter), 95);
  }

  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (10.7 + (i * 23 % 34) / 10);
    const z = (i * 47 % 204) / 10 - 10.8;
    const height = 1.12 + (i % 5) * 0.20;
    cylinder(palette.soil, x, height / 2, z, 0.12, height, 0.12);
    for (let leaf = 0; leaf < 4; leaf++) {
      ball(['#677d56', '#506e50', '#789060', '#597653'][leaf], x + Math.cos(leaf * 2) * 0.47,
        height + leaf * 0.19, z + Math.sin(leaf * 2) * 0.45, 0.84, 0.91, 0.78);
    }
  }
  for (let i = 0; i < 10; i++) {
    ball(i % 2 ? '#98b1a5' : '#8aa79c', (i - 4.5) * 10, -0.4, -26 - i % 3 * 4,
      5.9 + i % 3 * 2, 4.4 + i % 4 * 1.3, 4.7);
  }
  const ground = new Mesh(new CircleGeometry(72, 64), new MeshStandardMaterial({ color: '#9cae82' }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.66;
  scene.add(ground);

  for (const { geometry, color, matrices } of batches.values()) {
    const mesh = new InstancedMesh(geometry, color === 'lamp' ? lights : new MeshStandardMaterial({ color }), matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    scene.add(mesh);
  }

  return lights;
}

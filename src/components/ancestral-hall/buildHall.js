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

  function addInstance(geometry, color) {
    const key = geometry.uuid + color;
    if (!batches.has(key)) batches.set(key, { geometry, color, matrices: [] });
    pose.updateMatrix();
    batches.get(key).matrices.push(pose.matrix.clone());
  }

  function piece(geometry, color, x, y, z, w, h, d, tilt = 0, yaw = 0, roll = 0) {
    pose.position.set(x, y, z);
    pose.scale.set(w, h, d);
    pose.rotation.set(tilt, yaw, roll);
    addInstance(geometry, color);
  }

  const box = (color, ...args) => piece(cube, color, ...args);
  const ball = (color, ...args) => piece(sphere, color, ...args);
  const cylinder = (color, ...args) => piece(column, color, ...args);

  const up = new Vector3(0, 1, 0);
  const spanDirection = new Vector3();
  function span(geometry, color, start, end, radius) {
    spanDirection.subVectors(end, start);
    pose.position.copy(start).lerp(end, 0.5);
    pose.scale.set(radius, spanDirection.length(), radius);
    pose.quaternion.setFromUnitVectors(up, spanDirection.normalize());
    addInstance(geometry, color);
  }

  function curvedTrim(points, color, radius) {
    const path = new CatmullRomCurve3(points);
    scene.add(new Mesh(new TubeGeometry(path, 24, radius, 6, false), new MeshStandardMaterial({ color })));
  }

  function tiledRoof(x, y, z, width, depth, rise, hue = '#a7442c', ornate = false) {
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
        y + rise * (1 - side) ** 1.33 + hips ** 2 * (0.08 + side * (ornate ? 0.76 : 0.38)) + ridge,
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

    for (const edge of [0, 1]) {
      curvedTrim(Array.from({ length: 11 }, (_, i) => sample(i / 10, edge, 0.03)), palette.trim, 0.065);
      curvedTrim(Array.from({ length: 11 }, (_, i) => sample(i / 10, edge, 0.08)), palette.gold, 0.022);
      curvedTrim(Array.from({ length: 9 }, (_, i) => sample(edge, i / 8, 0.035)), palette.gold, 0.04);
    }
    curvedTrim(Array.from({ length: 9 }, (_, i) => sample(i / 8, 0.5, 0.10)), hue, 0.11);
    for (const side of [0, 1]) {
      const tip = sample(side, 0.5, 0.21);
      ball(palette.gold, tip.x, tip.y, tip.z, 0.11, 0.13, 0.11);
      if (ornate) {
        for (const edge of [0, 1]) {
          const direction = side === 0 ? -1 : 1;
          const corner = sample(side, edge, 0.07);
          const ornament = [[-0.42, -0.36], [0, 0], [0.27, 0.23], [0.32, 0.46], [0.19, 0.51]];
          curvedTrim(ornament.map(([dx, dy]) => corner.clone().add(new Vector3(dx * direction, dy, 0))), palette.gold, 0.054);
        }
      }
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

  box(palette.grass, 0, -0.25, -2.5, 32, 0.42, 48);
  box(palette.soil, 0, -0.52, -2.5, 32.35, 0.23, 48.35);
  box('#548c85', 0, -0.37, -3.5, 42, 0.10, 51);
  for (const side of [-1, 1]) {
    box('#799b73', side * 24.2, -0.22, -3.5, 6.5, 0.40, 52);
    box('#b8b49b', side * 20.9, -0.06, -3.5, 0.28, 0.25, 50.9);
    box('#c6b89a', side * 15.95, 0.02, -3.5, 0.30, 0.22, 47.7);
    for (let mark = 0; mark < 42; mark++) {
      const z = mark * 1.1 - 26;
      box('#72aaa1', side * (16.75 + (mark * 11 % 33) / 10),
        -0.314, z, 0.36 + mark % 4 * 0.17, 0.006, 0.035);
    }
  }
  paving(0, -5.55, 20, 9.1, 0.82);
  paving(0, 9.5, 10.8, 6.4, 0.72);
  paving(0, 15.4, 25.7, 10.3, 0.83);
  paving(0, -15.60, 22, 11.3, 0.87);
  paving(-12.05, -0.7, 2.55, 28.6, 0.78);
  paving(12.05, -0.7, 2.55, 28.6, 0.78);
  box('#9c513d', 0, 0.086, 15.5, 3.2, 0.022, 10.35);
  for (const x of [-1.65, 1.65]) box('#c99454', x, 0.098, 15.5, 0.12, 0.023, 10.33);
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

  const hallZ = -6.95;
  const porchZ = -4.05;
  const facadeZ = -5.65;
  const bayWidth = 2.83;
  box(palette.stone, 0, 0.36, -6.74, 16.55, 0.72, 6.55);
  box(palette.pale, 0, 0.71, -6.70, 16.9, 0.19, 6.75);
  box('#d8c7a2', 0, 0.82, -6.73, 16.5, 0.11, 6.5);
  for (let step = 0; step < 5; step++) {
    const top = (step + 1) * 0.17;
    const depth = 2.75 - step * 0.45;
    box(step % 2 ? '#c4b18d' : palette.pale, 0, top / 2, -3.65 + depth / 2, 7.4, top, depth);
    box('#eee0bd', 0, top - 0.025, -3.65 + depth, 7.54, 0.052, 0.126);
  }

  for (const side of [-1, 1]) {
    const slope = [[0.15, -1.01], [0.35, -1.36], [0.62, -2.08], [0.88, -3.05], [0.90, -3.55]];
    const rail = slope.map(([y, z]) => new Vector3(side * 3.85, y, z));
    curvedTrim(rail, palette.stone, 0.15);
    curvedTrim(rail.map((point) => point.clone().add(new Vector3(0, 0.13, 0))), palette.pale, 0.057);
    box(palette.stone, side * 3.85, 0.19, -1.12, 0.38, 0.38, 0.44);
    ball(palette.pale, side * 3.85, 0.44, -1.12, 0.23, 0.15, 0.23);
    for (let i = 0; i < 6; i++) {
      const x = side * (4.35 + i * 0.73);
      box(palette.stone, x, 1.12, -3.62, 0.12, 0.64, 0.17);
      box(palette.pale, x, 1.44, -3.62, 0.78, 0.12, 0.24);
      if (i < 5) {
        box(palette.pale, x + side * 0.365, 1.10, -3.62, 0.55, 0.30, 0.12);
        ball('#b29d76', x + side * 0.365, 1.10, -3.54, 0.17, 0.075, 0.038);
      }
    }
  }

  box(palette.plaster, 0, 2.67, -9.4, 14.55, 3.73, 0.42);
  for (const x of [-7.06, 7.06]) box(palette.plaster, x, 2.67, -7.59, 0.37, 3.73, 3.98);
  box('#39251c', 0, 2.76, facadeZ - 0.14, 14.15, 3.86, 0.26);
  for (let bay = -2; bay <= 2; bay++) {
    const x = bay * bayWidth;
    box(palette.wood, x, 2.49, facadeZ, 2.58, 3.27, 0.22);
    box('#53271e', x, 2.49, facadeZ + 0.126, 2.4, 3.08, 0.035);
    for (let panel = -1; panel <= 1; panel++) {
      const px = x + panel * 0.75;
      box(panel ? '#753729' : '#823e28', px, 1.81, facadeZ + 0.17, 0.69, 1.52, 0.07);
      box('#52291e', px, 1.82, facadeZ + 0.216, 0.50, 1.26, 0.023);
      box('#a16b39', px, 1.82, facadeZ + 0.231, 0.36, 0.88, 0.021);
      for (let bar = -1; bar <= 1; bar++) {
        box(palette.gold, px + bar * 0.18, 3.17, facadeZ + 0.17, 0.037, 0.92, 0.06);
      }
    }
    for (const y of [2.64, 3.74, 4.16]) box(palette.gold, x, y, facadeZ + 0.15, 2.42, 0.055, 0.08);
    box('#541e1a', x, 4.69, porchZ + 0.15, 2.36, 0.46, 0.15);
    for (let trim = -2; trim <= 2; trim++) {
      ball(trim % 2 ? '#b77539' : palette.gold, x + trim * 0.37, 4.70, porchZ + 0.24, 0.14, 0.105, 0.039);
    }
  }

  for (let col = 0; col < 6; col++) {
    const x = (col - 2.5) * bayWidth;
    for (const z of [porchZ, -9.32]) {
      cylinder('#9b927c', x, 0.98, z, 0.35, 0.26, 0.35);
      cylinder(palette.pale, x, 1.12, z, 0.30, 0.08, 0.30);
      cylinder('#702e26', x, 2.79, z, 0.23, 3.31, 0.23);
      cylinder(palette.gold, x, 4.32, z, 0.245, 0.12, 0.245);
      for (let bracket = 0; bracket < 3; bracket++) {
        box(bracket % 2 ? palette.red : '#79382c', x, 4.43 + bracket * 0.14, z, 0.65 + bracket * 0.34, 0.14, 0.35 + bracket * 0.20);
      }
    }
  }

  box('#481f1c', 0, 4.74, porchZ, 15.35, 0.49, 0.34);
  box(palette.gold, 0, 4.95, porchZ + 0.19, 15.10, 0.073, 0.083);
  box(palette.wood, 0, 4.79, -9.32, 15.4, 0.40, 0.47);
  for (const x of [-7.1, 7.1]) box(palette.wood, x, 4.73, hallZ, 0.39, 0.38, 5.3);
  tiledRoof(0, 5.01, hallZ, 17.15, 7.08, 1.73, '#a64831', true);
  box('#692d23', 0, 6.06, hallZ, 11.35, 0.68, 3.02);
  box(palette.gold, 0, 6.24, hallZ + 1.53, 11.32, 0.055, 0.07);
  for (let finial = -12; finial <= 12; finial++) {
    box('#b37740', finial * 0.44, 6.10, hallZ + 1.535, 0.16, 0.23, 0.08);
  }
  tiledRoof(0, 6.38, hallZ, 12.42, 4.13, 1.12, '#ad5134', true);
  for (const side of [-1, 1]) {
    curvedTrim([[0.97, 7.55], [1.49, 7.71], [2.04, 7.65], [2.40, 7.85], [2.64, 8.10], [2.53, 8.24], [2.35, 8.13]]
      .map(([x, y]) => new Vector3(side * x, y, hallZ)), '#dbad61', 0.092);
    curvedTrim([[3.65, 7.54], [4.12, 7.60], [4.49, 7.77], [4.56, 7.96]]
      .map(([x, y]) => new Vector3(side * x, y, hallZ)), palette.gold, 0.075);
  }
  ball('#d89740', 0, 7.89, hallZ, 0.24, 0.245, 0.19);
  cylinder(palette.gold, 0, 7.62, hallZ, 0.17, 0.22, 0.17);
  sign('ĐỖ TỘC TỪ ĐƯỜNG', 0, 4.56, porchZ + 0.49, 5.47, 0.75);

  for (const side of [-1, 1]) {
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
    planter.position.set(6.78 * side, 2.16, 0.12);
    planter.scale.setScalar(1.23);
    planter.rotation.y = side * 0.4;
    scene.add(planter);
    bloomMaiTree(createMaiTree(planter, { fullCrown: true }), 95);
  }

  function pavilion(x, z, width, depth, base, accent) {
    const front = z + depth * 0.37;
    const back = z - depth * 0.37;
    const beam = base + 2.65;
    box(palette.stone, x, base - 0.24, z, width - 0.28, 0.45, depth - 0.12);
    box(palette.pale, x, base, z, width, 0.16, depth);
    for (const dx of [-0.37, 0, 0.37]) {
      for (const pz of [front, back]) {
        cylinder(palette.stone, x + dx * width, base + 0.23, pz, 0.18, 0.31, 0.18);
        cylinder(palette.wood, x + dx * width, base + 1.43, pz, 0.105, 2.45, 0.105);
        cylinder(palette.gold, x + dx * width, beam - 0.2, pz, 0.13, 0.10, 0.13);
      }
    }
    for (const pz of [front, back]) {
      box(palette.wood, x, beam, pz, width - 0.35, 0.22, 0.24);
      box(palette.gold, x, beam + 0.08, pz + 0.14, width - 0.55, 0.046, 0.06);
    }
    for (const sx of [-0.37, 0.37]) box(palette.wood, x + sx * width, beam, z, 0.22, 0.25, depth - 0.3);
    tiledRoof(x, beam + 0.14, z, width + 0.46, depth + 0.46, 0.82, accent);
    box('#967958', x, base + 0.31, z - depth * 0.24, width * 0.64, 0.22, 0.48);
  }

  for (const side of [-1, 1]) {
    pavilion(side * 7.55, 15.6, 4.24, 3.46, 0.36, '#a6432f');
    pavilion(side * 12.0, 4.15, 3.35, 2.8, 0.37, '#a34a31');
    paving(side * 14.9, 6.85, 2.45, 1.95, 0.62);
    paving(side * 23.65, 6.85, 5.08, 1.95, 0.65);
    const bridgeZ = 6.85;
    const arch = (x) => 0.14 + 0.90 * (1 - ((x - 18.45) / 2.72) ** 2);
    for (let plank = 0; plank < 22; plank++) {
      const x = 15.73 + (plank + 0.5) * 5.44 / 22;
      const y = arch(x);
      const slope = side * Math.atan((arch(x + 0.1) - arch(x - 0.1)) / 0.2);
      box(plank % 2 ? '#ae7950' : '#bf8962', side * x, y, bridgeZ, 0.256, 0.12, 1.75, 0, 0, slope);
      for (const z of [bridgeZ - 0.78, bridgeZ + 0.78]) {
        box(palette.red, side * x, y + 0.48, z, 0.274, 0.07, 0.07, 0, 0, slope);
        box(palette.wood, side * x, y + 0.29, z, 0.274, 0.056, 0.05, 0, 0, slope);
        if (plank % 3 === 0) box(palette.wood, side * x, y + 0.23, z, 0.11, 0.52, 0.11);
      }
    }
    for (const z of [-13, -7, -1, 11, 17]) {
      const x = side * (22.7 + Math.abs(z % 3) * 0.55);
      cylinder('#776a4d', x, 0.53, z, 0.11, 1.18, 0.11);
      ball('#688a62', x, 1.55, z, 0.78, 0.81, 0.72);
      ball('#7c9d6a', x + side * 0.48, 1.39, z + 0.21, 0.61, 0.61, 0.56);
    }
    for (let i = 0; i < 9; i++) {
      const x = side * (3.0 + i * 1.05);
      box(palette.stone, x, 0.38, 20.65, 0.16, 0.64, 0.19);
      box(palette.pale, x + side * 0.39, 0.58, 20.65, 0.91, 0.095, 0.14);
    }
    for (const z of [11.4, 18.5]) {
      const x = side * 2.76;
      cylinder(palette.stone, x, 0.17, z, 0.24, 0.34, 0.24);
      cylinder(palette.wood, x, 1.10, z, 0.083, 1.92, 0.083);
      box(palette.wood, x - side * 0.19, 2.08, z, 0.5, 0.085, 0.085);
      ball('lamp', x - side * 0.37, 1.83, z, 0.17, 0.23, 0.17);
    }
    for (const z of [12.85, 17.48]) {
      const x = side * 10.65;
      box(palette.stone, x, 0.14, z, 1.52, 0.26, 1.22);
      box(palette.soil, x, 0.27, z, 1.33, 0.050, 1.02);
      for (let flower = 0; flower < 16; flower++) {
        const px = x + (flower % 4 - 1.5) * 0.29;
        const pz = z + (Math.floor(flower / 4) - 1.5) * 0.22;
        ball('#648657', px, 0.34, pz, 0.13, 0.105, 0.13);
        ball(side === 1 ? '#e9bd48' : '#dc9988', px, 0.44, pz, 0.069, 0.043, 0.067);
      }
    }
    for (let i = 0; i < 16; i++) {
      const z = -3.65 - i * 0.86;
      const x = side * 10.7;
      cylinder(palette.wood, x - 0.62, 1.05, z, 0.082, 1.91, 0.082);
      cylinder(palette.wood, x + 0.62, 1.05, z, 0.082, 1.91, 0.082);
      box(palette.pale, x, 0.1, z, 1.60, 0.16, 0.87);
      if (i % 4 === 1) ball('lamp', x - side * 0.65, 1.76, z, 0.12, 0.17, 0.12);
    }
    tiledRoof(side * 10.7, 2.08, -10.1, 2.2, 13.75, 0.44, '#914733');
  }

  const rearZ = -16.45;
  box(palette.stone, 0, 0.30, rearZ, 12.5, 0.59, 5.15);
  box(palette.plaster, 0, 2.28, rearZ - 0.51, 11.18, 3.45, 2.64);
  for (let bay = -2; bay <= 2; bay++) {
    const x = bay * 2.1;
    box(palette.wood, x, 2.06, rearZ + 1.01, 1.72, 2.63, 0.33);
    for (let stile = -2; stile <= 2; stile++) box('#ae7848', x + stile * 0.242, 2.51, rearZ + 1.20, 0.053, 0.88, 0.06);
  }
  for (let columnIndex = 0; columnIndex < 6; columnIndex++) {
    const x = (columnIndex - 2.5) * 2.1;
    cylinder(palette.wood, x, 2.34, rearZ + 1.87, 0.145, 3.50, 0.145);
  }
  tiledRoof(0, 4.17, rearZ, 12.35, 5.25, 1.22, '#994932', true);
  box('#804c33', 0, 5.12, rearZ, 7.1, 0.53, 1.99);
  tiledRoof(0, 5.44, rearZ, 7.92, 3.08, 0.74, '#a65737', true);
  sign('HẬU ĐƯỜNG', 0, 3.67, rearZ + 2.10, 3.15, 0.48);

  const leafGeometry = new BufferGeometry();
  leafGeometry.setAttribute('position', new Float32BufferAttribute([
    0, 0, 0, 0.43, -0.025, -0.12, 0.49, 0.055, 0, 1, -0.16, 0, 0.45, 0.01, 0.12,
  ], 3));
  leafGeometry.setIndex([0, 2, 1, 1, 2, 3, 0, 4, 2, 2, 4, 3]);
  leafGeometry.computeVertexNormals();
  const leafColors = ['#547840', '#6f914e', '#809751', '#436d42'];
  for (const side of [-1, 1]) {
    for (let clump = 0; clump < 9; clump++) {
      const x = side * (13.15 + (clump % 3) * 0.50);
      const z = -17.8 + clump * 2.94;
      for (let stem = 0; stem < 6; stem++) {
        const angle = stem * Math.PI * 2 / 6 + clump * 0.4;
        const outward = new Vector3(Math.cos(angle), 0, Math.sin(angle));
        const base = new Vector3(x, 0, z).addScaledVector(outward, 0.16 + stem * 0.035);
        const height = 2.55 + ((clump * 7 + stem * 13) % 17) * 0.13;
        const tip = base.clone().addScaledVector(outward, 0.46 + stem * 0.10);
        tip.y = height;
        const color = stem % 2 ? '#67834c' : '#456d42';
        span(column, color, base, tip, 0.037 + stem % 3 * 0.005);
        const joints = Math.ceil(height / 0.42);
        for (let node = 1; node < joints; node++) {
          const point = base.clone().lerp(tip, node / joints);
          span(column, '#9d9d61', point, point.clone().lerp(tip, 0.007), 0.051);
          if (node < joints * 0.50) continue;
          const spray = outward.clone().applyAxisAngle(up, node % 2 ? 0.70 : -0.78);
          const twigEnd = point.clone().addScaledVector(spray, 0.29 + node % 3 * 0.09);
          twigEnd.y += 0.13;
          span(column, '#647a43', point, twigEnd, 0.011);
          for (let leaf = 0; leaf < 4; leaf++) {
            const anchor = point.clone().lerp(twigEnd, 0.30 + leaf * 0.22);
            const yaw = -Math.atan2(spray.z, spray.x) + (leaf % 2 ? 0.72 : -0.72);
            const length = 0.22 + (leaf + node) % 3 * 0.067;
            piece(leafGeometry, leafColors[(node + clump + leaf) % leafColors.length], anchor.x, anchor.y,
              anchor.z, length, 0.7, 0.28, leaf % 2 ? -0.58 : 0.48, yaw);
          }
        }
      }
    }
  }
  for (let i = 0; i < 10; i++) {
    ball(i % 2 ? '#98b1a5' : '#8aa79c', (i - 4.5) * 10, -0.4, -36 - i % 3 * 5,
      5.9 + i % 3 * 2, 4.4 + i % 4 * 1.3, 4.7);
  }
  const ground = new Mesh(new CircleGeometry(72, 64), new MeshStandardMaterial({ color: '#9cae82' }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.66;
  scene.add(ground);

  for (const { geometry, color, matrices } of batches.values()) {
    const material = color === 'lamp' ? lights : new MeshStandardMaterial({ color });
    if (geometry === leafGeometry) material.side = DoubleSide;
    const mesh = new InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    scene.add(mesh);
  }

  return lights;
}

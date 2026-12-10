export const RELATIVE_GROUPS = {
  grandparents: 'Ông bà nội',
  parents: 'Cha mẹ',
  unclesAunts: 'Anh chị em của bố',
  cousins: 'Anh chị em họ bên nội',
  paternalUnclesChildren: 'Con của anh trai bố',
  fathersYoungerBrother: 'Em trai của bố',
  fathersYoungerSister: 'Em gái của bố',
  siblings: 'Anh chị em ruột hoặc cùng cha/mẹ',
  children: 'Con',
  grandchildren: 'Cháu (con của con)',
};

/** Dùng cha/mẹ ghi trong hồ sơ, bổ sung từ liên kết dòng tộc nếu hồ sơ cũ thiếu trường tương ứng. */
export function buildRelativeIndex(members, byId) {
  const parentsById = new Map();
  const childrenById = new Map();
  for (const person of members) {
    const lineageParent = byId.get(person.lineageParentId);
    const parents = {
      father: byId.get(person.fatherId ?? (lineageParent?.gender === 'male' ? lineageParent.id : null)),
      mother: byId.get(person.motherId ?? (lineageParent?.gender === 'female' ? lineageParent.id : null)),
    };
    parentsById.set(person.id, parents);
    for (const parent of Object.values(parents)) {
      if (!parent || parent.id === person.id) continue;
      if (!childrenById.has(parent.id)) childrenById.set(parent.id, []);
      childrenById.get(parent.id).push(person);
    }
  }
  return { parentsById, childrenById };
}

export const RELATIVE_STEPS = {
  father: 'Bố',
  mother: 'Mẹ',
  olderBrother: 'Anh trai',
  olderSister: 'Chị gái',
  youngerBrother: 'Em trai',
  youngerSister: 'Em gái',
  sibling: 'Anh chị em',
  child: 'Con',
  grandchild: 'Cháu',
};

const siblingSteps = {
  olderBrother: ['male', true],
  olderSister: ['female', true],
  youngerBrother: ['male', false],
  youngerSister: ['female', false],
};

// Chỉ xác định vai trên khi hồ sơ có thứ tự sinh hoặc ngày/năm sinh đủ để so sánh.
function isOlder(relative, person) {
  if (relative.birthOrder != null && person.birthOrder != null && relative.birthOrder !== person.birthOrder) {
    return relative.birthOrder < person.birthOrder;
  }
  const relativeYear = Number(relative.birthDate?.slice(0, 4) || relative.birthYear);
  const personYear = Number(person.birthDate?.slice(0, 4) || person.birthYear);
  if (relativeYear && personYear && relativeYear !== personYear) return relativeYear < personYear;
  return Boolean(relative.birthDate && person.birthDate && relative.birthDate.slice(0, 10) < person.birthDate.slice(0, 10));
}

function sortResults(results) {
  return [...results.values()].sort((a, b) => a.member.fullName.localeCompare(b.member.fullName, 'vi'));
}

/** Duyệt các đời từ người gốc, bỏ vòng lặp và giữ lại đường đi tới từng người. */
function descendantPaths(childrenById, person, depth) {
  if (depth !== Infinity && (!Number.isSafeInteger(depth) || depth < 1 || depth >= childrenById.size + 1)) return [];
  let level = [[person]];
  const descendants = new Map();

  for (let distance = 1; level.length && distance <= depth; distance++) {
    level = level.flatMap((path) => (childrenById.get(path.at(-1).id) ?? [])
      .filter((child) => !path.some(({ id }) => id === child.id))
      .map((child) => [...path, child]));
    if (depth !== Infinity && distance !== depth) continue;
    for (const path of level) {
      const id = path.at(-1).id;
      if (!descendants.has(id)) descendants.set(id, path.slice(1));
    }
  }

  return [...descendants.values()];
}

export function findRelativesBySteps({ parentsById, childrenById }, person, steps, depth) {
  let paths = [[person]];

  for (const step of steps) {
    const nextPaths = paths.flatMap((path) => {
      const current = path.at(-1);
      const parents = parentsById.get(current.id) ?? {};
      if (step === 'father' || step === 'mother') {
        return parents[step] ? [[...path, parents[step]]] : [];
      }
      if (step === 'child') {
        return (childrenById.get(current.id) ?? []).map((child) => [...path, child]);
      }
      if (step === 'grandchild' || step === 'descendants' || step === 'exactDepth') {
        const generations = step === 'grandchild' ? 2 : step === 'descendants' ? Infinity : depth;
        return descendantPaths(childrenById, current, generations).map((tail) => [...path, ...tail]);
      }
      const rule = siblingSteps[step];
      return Object.values(parents).filter(Boolean).flatMap((parent) =>
        (childrenById.get(parent.id) ?? [])
          .filter((member) => member.id !== current.id && (!rule || (
            member.gender === rule[0] && (rule[1] ? isOlder(member, current) : isOlder(current, member))
          )))
          .map((sibling) => [...path, parent, sibling]),
      );
    });
    // Hai người cùng cha lẫn mẹ có thể trùng ở hai đường. Các bước sau
    // chỉ phụ thuộc vào người cuối nên giữ một đường cho mỗi kết quả.
    paths = [...new Map(nextPaths.map((path) => [path.at(-1).id, path])).values()];
  }

  const results = new Map();
  for (const path of paths) {
    const member = path.at(-1);
    if (member.id !== person.id && !results.has(member.id)) results.set(member.id, { member, path });
  }
  return sortResults(results);
}

const presetSteps = {
  grandchildren: ['grandchild'],
  paternalUnclesChildren: ['father', 'olderBrother', 'child'],
  fathersYoungerBrother: ['father', 'youngerBrother'],
  fathersYoungerSister: ['father', 'youngerSister'],
};

export function findRelatives(index, person, group) {
  if (presetSteps[group]) return findRelativesBySteps(index, person, presetSteps[group]);

  const { parentsById, childrenById } = index;
  const parents = (member) => parentsById.get(member.id) ?? {};
  const children = (member) => childrenById.get(member.id) ?? [];
  const { father, mother } = parents(person);
  const selectedParents = (group === 'parents' || group === 'siblings' ? [father, mother] : [father]).filter(Boolean);
  const results = new Map();

  function add(path) {
    const member = path.at(-1);
    if (new Set(path.map(({ id }) => id)).size !== path.length || results.has(member.id)) return;
    results.set(member.id, { member, path });
  }

  if (group === 'children') {
    children(person).forEach((child) => add([person, child]));
  } else {
    for (const parent of selectedParents) {
      if (group === 'parents') add([person, parent]);
      if (group === 'siblings') children(parent).forEach((sibling) => add([person, parent, sibling]));
      if (['parents', 'siblings'].includes(group)) continue;

      for (const grandparent of Object.values(parents(parent)).filter(Boolean)) {
        if (group === 'grandparents') {
          add([person, parent, grandparent]);
          continue;
        }
        for (const relative of children(grandparent)) {
          if (relative.id === parent.id) continue;
          const path = [person, parent, grandparent, relative];
          if (group === 'unclesAunts') add(path);
          if (group === 'cousins') {
            children(relative).forEach((cousin) => add([...path, cousin]));
          }
        }
      }
    }
  }
  return sortResults(results);
}

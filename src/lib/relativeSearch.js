export const RELATIVE_GROUPS = {
  grandparents: 'Ông bà',
  parents: 'Cha mẹ',
  unclesAunts: 'Anh chị em của cha mẹ',
  cousins: 'Anh chị em họ đời thứ nhất',
  paternalUnclesChildren: 'Con của anh trai bố',
  siblings: 'Anh chị em ruột hoặc cùng cha/mẹ',
  children: 'Con',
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

// Chỉ xác định vai anh khi có thứ tự sinh hoặc ngày/năm sinh đủ để so sánh.
function isOlderBrother(relative, parent) {
  if (relative.gender !== 'male') return false;
  if (relative.birthOrder != null && parent.birthOrder != null && relative.birthOrder !== parent.birthOrder) {
    return relative.birthOrder < parent.birthOrder;
  }
  const relativeYear = Number(relative.birthDate?.slice(0, 4) || relative.birthYear);
  const parentYear = Number(parent.birthDate?.slice(0, 4) || parent.birthYear);
  if (relativeYear && parentYear && relativeYear !== parentYear) return relativeYear < parentYear;
  return Boolean(relative.birthDate && parent.birthDate && relative.birthDate.slice(0, 10) < parent.birthDate.slice(0, 10));
}

export function findRelatives({ parentsById, childrenById }, person, group, side = 'both') {
  const parents = (member) => parentsById.get(member.id) ?? {};
  const children = (member) => childrenById.get(member.id) ?? [];
  const { father, mother } = parents(person);
  const paternalUnclesChildren = group === 'paternalUnclesChildren';
  const selectedParents = [side !== 'maternal' && father, !paternalUnclesChildren && side !== 'paternal' && mother].filter(Boolean);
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
          if (group === 'cousins' || (paternalUnclesChildren && isOlderBrother(relative, parent))) {
            children(relative).forEach((cousin) => add([...path, cousin]));
          }
        }
      }
    }
  }
  return [...results.values()].sort((a, b) => a.member.fullName.localeCompare(b.member.fullName, 'vi'));
}

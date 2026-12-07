// The shape of an apartment that is not a plain rectangle. No React in this file.
//
// A room always has a width and a length. For a plain room that rectangle IS the
// room. A shaped room also has three lists, all optional:
//
//   shape   the corners of the outline, in order round the room. Every wall meets
//           the next at a right angle, so the outline can be an L, a T, or have
//           notches and alcoves.
//   inner   walls inside the outline that split it into areas (a bathroom, a
//           bedroom). Each one is a straight line from `a` to `b`. A doorway is a
//           gap left between two inner walls.
//   areas   the names of those areas, each with a spot to write the name at.
//
// Every point in these lists is stored as two fractions [u, v] of the room's width
// and length: u runs 0 (left wall) to 1 (right wall), v runs 0 (back wall) to 1
// (front wall). So when the room is made wider or longer, the shape stretches with
// it and nothing else has to change.

const WALL = 0.1; // how thick a wall is, in metres

// Is this room more than a plain rectangle?
export function hasShape(room) {
  return Array.isArray(room.shape) && room.shape.length >= 4;
}

// A point [u, v] in metres, measured from the middle of the room like everything else.
export function toMetres([u, v], room) {
  return { x: (u - 0.5) * room.width, z: (v - 0.5) * room.length };
}

// The corners of the outline in metres. A plain room gives its four corners.
export function shapePoints(room) {
  const corners = hasShape(room) ? room.shape : [[0, 0], [1, 0], [1, 1], [0, 1]];
  return corners.map((corner) => toMetres(corner, room));
}

// Is the spot (u, v) inside the outline? This is the usual test: count how many
// walls a line from the spot to the far right crosses. An odd count means inside.
function insideOutline(u, v, corners) {
  let inside = false;
  for (let i = 0; i < corners.length; i += 1) {
    const [u1, v1] = corners[i];
    const [u2, v2] = corners[(i + 1) % corners.length];
    const crosses = v1 > v !== v2 > v && u < ((u2 - u1) * (v - v1)) / (v2 - v1) + u1;
    if (crosses) inside = !inside;
  }
  return inside;
}

// The outline cuts the room's rectangle into a grid: one line at every corner's u
// and one at every corner's v. Each square of that grid is either all inside the
// outline or all outside it. This gives back the grid lines and, for every square,
// whether it is part of the floor.
function gridOf(room) {
  const us = [...new Set(room.shape.map(([u]) => u))].sort((a, b) => a - b);
  const vs = [...new Set(room.shape.map(([, v]) => v))].sort((a, b) => a - b);
  const cells = [];
  for (let row = 0; row < vs.length - 1; row += 1) {
    for (let column = 0; column < us.length - 1; column += 1) {
      const isFloor = insideOutline((us[column] + us[column + 1]) / 2, (vs[row] + vs[row + 1]) / 2, room.shape);
      cells.push({ row, column, isFloor, u1: us[column], u2: us[column + 1], v1: vs[row], v2: vs[row + 1] });
    }
  }
  return { us, vs, cells };
}

// The parts of the room's rectangle that are NOT floor, as boxes in metres.
// An L-shaped room has one: the corner that is missing.
export function cutOuts(room) {
  if (!hasShape(room)) return [];
  return gridOf(room)
    .cells.filter((cell) => !cell.isFloor)
    .map((cell) => {
      const from = toMetres([cell.u1, cell.v1], room);
      const to = toMetres([cell.u2, cell.v2], room);
      return { minX: from.x, maxX: to.x, minZ: from.z, maxZ: to.z };
    });
}

// The inner walls as boxes in metres, 10 cm thick, with the wall's own id.
export function innerWalls(room) {
  return (room.inner || []).map((wall) => {
    const a = toMetres(wall.a, room);
    const b = toMetres(wall.b, room);
    return {
      id: wall.id,
      minX: Math.min(a.x, b.x) - WALL / 2,
      maxX: Math.max(a.x, b.x) + WALL / 2,
      minZ: Math.min(a.z, b.z) - WALL / 2,
      maxZ: Math.max(a.z, b.z) + WALL / 2,
    };
  });
}

// Does a box on the floor (its middle and its width and depth) stand on something
// that is not floor: a missing corner of the outline, or an inner wall?
// One centimetre of overlap is let through, so a piece can stand flush to a wall.
export function offTheFloor(box, room) {
  if (!hasShape(room) && !(room.inner || []).length) return false;
  const SLACK = 0.01;
  const overlaps = (solid) =>
    box.x - box.w / 2 < solid.maxX - SLACK &&
    box.x + box.w / 2 > solid.minX + SLACK &&
    box.z - box.d / 2 < solid.maxZ - SLACK &&
    box.z + box.d / 2 > solid.minZ + SLACK;
  return [...cutOuts(room), ...innerWalls(room)].some(overlaps);
}

// Is the spot (x, z) open floor, at least `margin` metres from a missing corner
// and from every inner wall? Used when the room score checks the walkways.
export function isOpenFloor(x, z, room, margin = 0) {
  return !offTheFloor({ x, z, w: margin * 2, d: margin * 2 }, room);
}

// Floor area in square metres, to one decimal. The area of an outline is found by
// adding up, for every wall, the thin slice between that wall and the origin.
export function shapeArea(room) {
  const points = shapePoints(room);
  let twice = 0;
  for (let i = 0; i < points.length; i += 1) {
    const here = points[i];
    const next = points[(i + 1) % points.length];
    twice += here.x * next.z - next.x * here.z;
  }
  return Math.round((Math.abs(twice) / 2) * 10) / 10;
}

// The stretches of one of the four outer walls ('back', 'left', 'right', 'front')
// where the outline does not run along it, because that corner of the rectangle is
// missing. Each is given the way a wall sees a window (see openingOf in room.js):
// `u` is its middle in metres from the wall's middle and `half` is half its width.
// A stretch that reaches the end of the wall is made 20 cm longer, so no stub of
// wall is left standing at a corner that is not there.
export function wallGaps(name, room) {
  if (!hasShape(room)) return [];
  const { us, vs, cells } = gridOf(room);
  const lastRow = vs.length - 2;
  const lastColumn = us.length - 2;
  const alongWall = cells.filter((cell) => {
    if (cell.isFloor) return false;
    if (name === 'back') return cell.row === 0;
    if (name === 'front') return cell.row === lastRow;
    if (name === 'left') return cell.column === 0;
    return cell.column === lastColumn;
  });
  const acrossWall = name === 'back' || name === 'front';
  const length = acrossWall ? room.width : room.length;
  // The wall's own direction runs against the room's on the front and left walls.
  const flip = name === 'front' || name === 'left' ? -1 : 1;
  return alongWall.map((cell) => {
    let from = ((acrossWall ? cell.u1 : cell.v1) - 0.5) * length;
    let to = ((acrossWall ? cell.u2 : cell.v2) - 0.5) * length;
    if (from <= -length / 2 + 0.001) from -= 0.2;
    if (to >= length / 2 - 0.001) to += 0.2;
    return { u: (flip * (from + to)) / 2, half: (to - from) / 2 };
  });
}

// Is a window or door (as its wall sees it) over a stretch of wall that is not there?
export function overGap(opening, gaps) {
  return gaps.some((gap) => Math.abs(opening.u - gap.u) < opening.half + gap.half);
}

// The walls of the outline that are NOT on the room's rectangle: the ones round a
// missing corner. Each has its two ends in metres and `out`, the direction that
// points away from the floor ('back', 'front', 'left' or 'right'), which says
// which side the wall's thickness goes on and when it is in the camera's way.
export function stepWalls(room) {
  if (!hasShape(room)) return [];
  const onEdge = (value) => value < 0.0005 || value > 0.9995;
  const walls = [];
  room.shape.forEach((corner, index) => {
    const next = room.shape[(index + 1) % room.shape.length];
    const runsAcross = Math.abs(corner[1] - next[1]) < 0.0005; // same v: the wall runs left to right
    if (runsAcross && onEdge(corner[1])) return; // on the back or front wall of the rectangle
    if (!runsAcross && onEdge(corner[0])) return; // on the left or right wall
    const middle = [(corner[0] + next[0]) / 2, (corner[1] + next[1]) / 2];
    let out;
    if (runsAcross) out = insideOutline(middle[0], middle[1] + 0.001, room.shape) ? 'back' : 'front';
    else out = insideOutline(middle[0] + 0.001, middle[1], room.shape) ? 'left' : 'right';
    walls.push({ id: `step-${index}`, a: toMetres(corner, room), b: toMetres(next, room), out });
  });
  return walls;
}

// ---------- tracing an outline over a picture ----------

// The next corner while tracing: every wall is level or upright, so the new point
// keeps either the last corner's x or its y, whichever it has moved less in.
export function squareUp(last, point) {
  const across = Math.abs(point.x - last.x);
  const down = Math.abs(point.y - last.y);
  return across >= down ? { x: point.x, y: last.y } : { x: last.x, y: point.y };
}

// Close a traced outline. If the last corner is not level with or straight above
// the first, one more corner is put in so the last two walls meet at a right angle.
// Corners that sit in the middle of a straight wall are then taken out.
export function closeOutline(points) {
  const first = points[0];
  const last = points[points.length - 1];
  const before = points[points.length - 2];
  const closed = [...points];
  if (last.x !== first.x && last.y !== first.y) {
    const cameAcross = before.y === last.y; // the last wall drawn runs left to right
    closed.push(cameAcross ? { x: last.x, y: first.y } : { x: first.x, y: last.y });
  }
  return closed.filter((point, index) => {
    const previous = closed[(index - 1 + closed.length) % closed.length];
    const next = closed[(index + 1) % closed.length];
    const onOneLine = (previous.x === point.x && point.x === next.x) || (previous.y === point.y && point.y === next.y);
    return !onOneLine;
  });
}

// Turn a traced outline (points in picture pixels) into what a room stores.
// `across` is how wide the whole outline is in metres, typed by the person: a
// picture has no scale, so that one length is what turns pixels into metres.
// `walls` are traced inner walls ({ a, b } in pixels) and `areas` are named spots.
export function roomFromTrace(points, across, walls, areas) {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const wide = Math.max(...xs) - left;
  const tall = Math.max(...ys) - top;
  const keep = (value) => Math.round(Math.min(Math.max(value, 0), 1) * 10000) / 10000;
  const fraction = (point) => [keep((point.x - left) / wide), keep((point.y - top) / tall)];
  return {
    width: Math.round(across * 100) / 100,
    length: Math.round(((across * tall) / wide) * 100) / 100,
    shape: points.map(fraction),
    inner: walls.map((wall, index) => ({ id: `inner-${index + 1}`, a: fraction(wall.a), b: fraction(wall.b) })),
    areas: areas.map((area, index) => ({ id: `area-${index + 1}`, name: area.name, kind: area.kind, at: fraction(area) })),
  };
}

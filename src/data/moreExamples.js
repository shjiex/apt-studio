// Two more example rooms for the "Add a room" dialog, beside the colour block
// living room in exampleRoom.js. No React in this file.
//
//   fullLivingRoom()     a large living room with a seating group, a dining corner,
//                        a desk, storage and wall decor: as much as a room can hold
//                        with every piece still reading Fits.
//   collegeApartment()   a small L-shaped studio with a bathroom, the kind of place
//                        a student rents. It uses the apartment outline, an inner
//                        wall and area names (see lib/shape.js).
//
// Every piece is written the way the app stores it: `type` is a catalog type, x and
// z are metres from the middle of the room (x: left is negative, z: the back wall is
// negative), and `rotation` is in degrees. At 0 a piece has its back to the back
// wall, at 90 to the right wall, at 180 to the front wall, at 270 to the left wall.
// The positions were checked with getFit (tests/logic/check-examples.mjs).

import { getItem } from './catalog.js';
import { DEFAULT_LIGHTING } from '../lib/light.js';
import { snapToRoom } from '../lib/room.js';
import { DEFAULT_SURFACES } from '../lib/surface.js';

// Turn a list of pieces into the room's furniture: leave out any piece the catalog
// no longer has, give each one an id such as "sofa-8", and let snapToRoom put the
// wall decor flat on its nearest wall.
function furnish(pieces, size) {
  return pieces
    .filter((piece) => getItem(piece.type))
    .map((piece, index) => snapToRoom({ id: `${piece.type}-${index + 1}`, existing: false, ...piece }, size));
}

// ---------- a full living room ----------

const LIVING_SIZE = {
  width: 6.2,
  length: 4.8,
  height: 2.6,
  windows: [
    { id: 'window-1', wall: 'left', along: 0.7, width: 1.4, bottom: 0.8, top: 2.2 },
    { id: 'window-2', wall: 'right', along: 0.62, width: 1.6, bottom: 0.8, top: 2.2 },
  ],
  doors: [{ id: 'door-1', wall: 'front', along: 0.55, width: 0.85 }],
};

const LIVING_PIECES = [
  // The TV wall is the back wall: a TV stand with the TV hung above it.
  { type: 'tv_stand', x: -1.0, z: -2.19, rotation: 0 },
  { type: 'wall_tv', x: -1.0, z: -2.4, rotation: 0 },
  { type: 'lamp', x: -2.85, z: -2.15, rotation: 0 },
  { type: 'plant', x: -2.2, z: -2.15, rotation: 0 },
  // The seating group on a large rug: a three seat sofa facing the TV, an armchair
  // at each end of the coffee table, two poufs and a side table at each end of the sofa.
  { type: 'rug_large', x: -1.0, z: -0.5, rotation: 0 },
  { type: 'coffee_table', x: -1.0, z: -0.6, rotation: 0 },
  { type: 'sofa_long', x: -1.0, z: 0.75, rotation: 180 },
  { type: 'armchair', x: -2.55, z: -0.6, rotation: 270 },
  { type: 'armchair', x: 0.55, z: -0.6, rotation: 90 },
  { type: 'pouf', x: -1.9, z: -1.45, rotation: 0 },
  { type: 'pouf', x: -0.1, z: -1.45, rotation: 0 },
  { type: 'side_table', x: -2.55, z: 0.75, rotation: 0 },
  { type: 'side_table', x: 0.55, z: 0.75, rotation: 0 },
  // Storage along the rest of the back wall, with a tall plant in the corner.
  { type: 'bookcase', x: 0.75, z: -2.24, rotation: 0 },
  { type: 'shelf_tall', x: 1.85, z: -2.25, rotation: 0 },
  { type: 'plant_tall', x: 2.75, z: -2.1, rotation: 0 },
  // The dining corner on the right, on a round rug: a table for four by the window.
  { type: 'round_rug', x: 2.0, z: 0.9, rotation: 0 },
  { type: 'dining_table', x: 2.0, z: 0.9, rotation: 90 },
  { type: 'dining_chair', x: 1.2, z: 0.55, rotation: 270 },
  { type: 'dining_chair', x: 1.2, z: 1.25, rotation: 270 },
  { type: 'dining_chair', x: 2.8, z: 0.55, rotation: 90 },
  { type: 'dining_chair', x: 2.8, z: 1.25, rotation: 90 },
  { type: 'sideboard', x: 2.875, z: -0.8, rotation: 90 },
  // A desk in the front left corner, a bench and a mirror by the door, one more plant.
  { type: 'desk', x: -2.5, z: 2.11, rotation: 180 },
  { type: 'chair', x: -2.55, z: 1.4, rotation: 0 },
  { type: 'bench', x: -1.0, z: 2.21, rotation: 180 },
  { type: 'floor_mirror', x: 1.3, z: 2.2, rotation: 180 },
  { type: 'plant', x: 2.8, z: 2.1, rotation: 0 },
  // On the walls: three prints over the armchair, a print over the sideboard, a
  // round mirror over the bench, a shelf and a clock on the back wall.
  { type: 'wall_gallery', x: -3.1, z: -0.9, rotation: 0 },
  { type: 'wall_art', x: 3.1, z: -0.8, rotation: 0 },
  { type: 'round_mirror', x: -1.0, z: 2.4, rotation: 0 },
  { type: 'wall_shelf', x: 0.75, z: -2.4, rotation: 0 },
  { type: 'wall_clock', x: 2.7, z: -2.4, rotation: 0 },
];

// ---------- a college apartment ----------

// An L-shaped studio, 6.4 m across and 5.2 m front to back, with the front right
// corner missing. The corners go round the room starting at the back left, each as
// two fractions of the width and the length (see lib/shape.js).
const COLLEGE_SIZE = {
  width: 6.4,
  length: 5.2,
  height: 2.5,
  shape: [[0, 0], [1, 0], [1, 0.62], [0.6, 0.62], [0.6, 1], [0, 1]],
  // The bathroom is the back right corner, behind one wall that stops short of the
  // step so there is a doorway. A short wall on the left screens the bed from the
  // living area.
  inner: [
    { id: 'inner-1', a: [0.7, 0], b: [0.7, 0.45] },
    { id: 'inner-2', a: [0, 0.62], b: [0.25, 0.62] },
  ],
  areas: [
    { id: 'area-1', name: 'Living room', kind: 'living', at: [0.22, 0.5] },
    { id: 'area-2', name: 'Bathroom', kind: 'bathroom', at: [0.85, 0.3] },
    { id: 'area-3', name: 'Bedroom', kind: 'bedroom', at: [0.41, 0.69] },
  ],
  windows: [
    { id: 'window-1', wall: 'back', along: 0.3, width: 1.4, bottom: 0.9, top: 2.0 },
    { id: 'window-2', wall: 'left', along: 0.8, width: 1.0, bottom: 0.9, top: 2.0 },
    { id: 'window-3', wall: 'right', along: 0.2, width: 0.6, bottom: 1.4, top: 2.0 },
  ],
  doors: [{ id: 'door-1', wall: 'front', along: 0.52, width: 0.85 }],
};

const COLLEGE_PIECES = [
  // Living area: a loveseat on the left wall facing a TV stand on the bathroom wall.
  { type: 'sofa_loveseat', x: -2.775, z: -1.3, rotation: 270 },
  { type: 'coffee_table', x: -1.85, z: -1.3, rotation: 90 },
  { type: 'tv_stand', x: 1.02, z: -1.3, rotation: 90 },
  { type: 'lamp', x: -2.9, z: -2.3, rotation: 0 },
  // A desk under the window with its chair, and a low bookcase beside it.
  { type: 'desk', x: -0.6, z: -2.31, rotation: 0 },
  { type: 'chair', x: -0.6, z: -1.6, rotation: 180 },
  { type: 'bookcase', x: 0.7, z: -2.44, rotation: 0 },
  // A small table for two between the living area and the door.
  { type: 'dining_table_small', x: 0.0, z: 0.0, rotation: 0 },
  { type: 'dining_chair', x: -0.8, z: 0.0, rotation: 270 },
  { type: 'dining_chair', x: 0.8, z: 0.0, rotation: 90 },
  { type: 'plant', x: -2.9, z: 0.2, rotation: 0 },
  // Bedroom: a double bed with its head to the left wall, a small rug beside it and
  // a wardrobe against the wall of the step.
  { type: 'bed_double', x: -2.2, z: 1.6, rotation: 270 },
  { type: 'rug_small', x: -0.6, z: 1.75, rotation: 0 },
  { type: 'wardrobe', x: 0.34, z: 1.2, rotation: 90 },
  // Bathroom: a small plant, and a mirror on its wall.
  { type: 'plant_small', x: 2.9, z: -2.3, rotation: 0 },
  { type: 'wall_mirror', x: 2.2, z: -2.6, rotation: 0 },
  // A print over the loveseat.
  { type: 'wall_art', x: -3.2, z: -1.3, rotation: 0 },
];

// Each example is made by a function, not kept as a constant, so every time one is
// opened the room gets its own id.
export function fullLivingRoom() {
  return {
    id: `room-${Date.now()}`,
    name: 'Full living room',
    kind: 'living',
    size: LIVING_SIZE,
    pieces: furnish(LIVING_PIECES, LIVING_SIZE),
    // A bright afternoon in May, lamps off.
    lighting: { ...DEFAULT_LIGHTING, month: 5, hour: 15 },
    surfaces: DEFAULT_SURFACES,
    // The first inside view: just inside the door, looking over the sofa at the TV.
    // Yaw 0 faces the back wall and a negative yaw turns you to the left.
    insideView: { stand: { x: 0.4, z: 1.95 }, look: { yaw: -25, pitch: -8 } },
  };
}

export function collegeApartment() {
  return {
    id: `room-${Date.now()}`,
    name: 'College apartment',
    kind: 'living',
    size: COLLEGE_SIZE,
    pieces: furnish(COLLEGE_PIECES, COLLEGE_SIZE),
    lighting: { ...DEFAULT_LIGHTING, month: 10, hour: 16 },
    surfaces: DEFAULT_SURFACES,
    // The first inside view: by the bathroom doorway, looking across the table at the loveseat.
    insideView: { stand: { x: 0.95, z: 0.4 }, look: { yaw: -60, pitch: -8 } },
  };
}

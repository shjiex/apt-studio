// Checks for the example rooms in src/data/moreExamples.js and for the apartment
// outline (src/lib/shape.js). Every piece of an example should read Fits, and a
// piece put over the missing corner of an L-shaped apartment should read Blocked.
//
// Run it from the project folder:   node tests/logic/check-examples.mjs
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const projectFolder = fileURLToPath(new URL('../..', import.meta.url));
const server = await createServer({ root: projectFolder, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
const room = await server.ssrLoadModule('/src/lib/room.js');
const shape = await server.ssrLoadModule('/src/lib/shape.js');
const feng = await server.ssrLoadModule('/src/lib/fengshui.js');
const more = await server.ssrLoadModule('/src/data/moreExamples.js');

let failures = 0;
function expect(name, got, want) {
  const isRight = JSON.stringify(got) === JSON.stringify(want);
  if (!isRight) failures += 1;
  console.log(`${isRight ? 'ok  ' : 'FAIL'} ${name}: ${JSON.stringify(got)}${isRight ? '' : ` (wanted ${JSON.stringify(want)})`}`);
}

for (const [name, make] of [['full living room', more.fullLivingRoom], ['college apartment', more.collegeApartment]]) {
  const example = make();
  // every piece that does not read Fits, with its tag
  const notFitting = example.pieces
    .map((piece) => [piece.id, room.getFit(piece, example.pieces, example.size)])
    .filter(([, fit]) => fit !== 'fits');
  expect(`${name}: pieces that do not fit`, notFitting, []);
  console.log(`     ${name}: ${example.pieces.length} pieces, score ${feng.getFengShui(example.pieces, example.size).score}, ${room.getArea(example.size)} m²`);
}

const college = more.collegeApartment();
expect('college apartment has an outline', shape.hasShape(college.size), true);
expect('its floor is smaller than its rectangle', room.getArea(college.size) < college.size.width * college.size.length, true);
expect('one missing corner', shape.cutOuts(college.size).length, 1);
expect('walls round the missing corner', shape.stepWalls(college.size).map((wall) => wall.out), ['front', 'right']);
expect('the front wall has a gap on its right', shape.wallGaps('front', college.size).length, 1);
expect('the back wall has no gap', shape.wallGaps('back', college.size).length, 0);
const sofa = { id: 'test', type: 'sofa', rotation: 0 };
expect('a sofa over the missing corner', room.getFit({ ...sofa, x: 2.0, z: 1.8 }, [], college.size), 'blocked');
expect('a sofa across the bathroom wall', room.getFit({ ...sofa, x: 1.28, z: -1.5 }, [], college.size), 'blocked');
expect('a sofa on open floor', room.getFit({ ...sofa, x: -1.2, z: 1.9, rotation: 180 }, [], college.size), 'fits');

// Tracing: six clicked corners of an L, closed, become six fractions.
const traced = shape.roomFromTrace(shape.closeOutline([{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }, { x: 200, y: 300 }, { x: 200, y: 150 }, { x: 0, y: 150 }]), 8, [], []);
expect('traced size', [traced.width, traced.length], [8, 6]);
expect('traced corners', traced.shape, [[0, 0], [1, 0], [1, 1], [0.5, 1], [0.5, 0.5], [0, 0.5]]);
expect('a point is squared up to the last corner', shape.squareUp({ x: 10, y: 10 }, { x: 200, y: 14 }), { x: 200, y: 10 });

console.log(failures === 0 ? 'all passed' : `${failures} failed`);
await server.close();
process.exit(failures === 0 ? 0 : 1);

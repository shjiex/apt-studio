import { getFootprint } from '../lib/room.js';
import { hangsOnWall } from '../data/catalog.js';
import { shapePoints, toMetres } from '../lib/shape.js';

// A small drawing of a room seen from above: its outline, its inner walls and a
// box for each piece of furniture on the floor. The example rooms use it as their
// picture in the "Add a room" dialog.
// The drawing is measured in metres from the middle of the room, the same as the
// room itself, so nothing has to be converted: viewBox does the scaling.
function MiniPlan({ room, pieces }) {
  const edge = 0.15; // a little air round the room, in metres
  const box = `${-room.width / 2 - edge} ${-room.length / 2 - edge} ${room.width + edge * 2} ${room.length + edge * 2}`;
  return (
    <svg className="mini-plan" viewBox={box} aria-hidden="true">
      <polygon className="mini-plan__floor" points={shapePoints(room).map((point) => `${point.x},${point.z}`).join(' ')} />
      {(room.inner || []).map((wall) => {
        const a = toMetres(wall.a, room);
        const b = toMetres(wall.b, room);
        return <line key={wall.id} className="mini-plan__wall" x1={a.x} y1={a.z} x2={b.x} y2={b.z} />;
      })}
      {pieces
        .filter((piece) => !hangsOnWall(piece.type))
        .map((piece) => {
          const { w, d } = getFootprint(piece);
          return <rect key={piece.id} className="mini-plan__piece" x={piece.x - w / 2} y={piece.z - d / 2} width={w} height={d} rx="0.04" />;
        })}
    </svg>
  );
}

export default MiniPlan;

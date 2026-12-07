import { useRef, useState } from 'react';
import Button from './Button.jsx';
import NumberField from './NumberField.jsx';
import Segmented from './Segmented.jsx';
import { ROOM_KINDS, kindOf } from '../lib/rooms.js';
import { closeOutline, roomFromTrace, squareUp } from '../lib/shape.js';
import { bigUnit, formatLength, fromBig, toBig } from '../lib/units.js';
import { asset } from '../lib/paths.js';

// A dialog for turning a picture of a floor plan into the apartment. You choose
// a picture (or the sample plan), then trace over it in three steps:
//
//   Outline      click each corner of the apartment in turn. Every wall is kept
//                level or upright, so the outline can be an L or have notches.
//   Inner walls  click the two ends of each wall inside it. Leave a gap where a
//                doorway is.
//   Areas        pick a kind (Bathroom, Bedroom) and click where it is.
//
// Last, you type ONE length you know: how wide the whole apartment is. A picture
// has no scale, so that one length is what turns pixels into metres.
// `units` is 'metric' or 'imperial': the width is typed in metres or in feet.
function PlanTrace({ room, units, onSave, onClose }) {
  const [picture, setPicture] = useState(null); // the picture's address once one is chosen
  const [step, setStep] = useState('outline'); // 'outline', 'walls' or 'areas'
  const [corners, setCorners] = useState([]); // the outline's corners so far, in picture pixels
  const [isClosed, setIsClosed] = useState(false); // has the outline been closed?
  const [walls, setWalls] = useState([]); // inner walls: { a, b } in picture pixels
  const [wallStart, setWallStart] = useState(null); // the first end of the inner wall being drawn
  const [areas, setAreas] = useState([]); // named spots: { x, y, name, kind }
  const [areaKind, setAreaKind] = useState('bathroom'); // the kind the next click names
  const [across, setAcross] = useState(''); // what the person typed for the whole width
  const [error, setError] = useState('');
  const [natural, setNatural] = useState(null); // the picture's own size in pixels, known once it has loaded
  const image = useRef(null); // the <img>, to turn a click into picture pixels

  // The person picked a picture file: read it into an address the page can show.
  function handleFile(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPicture(reader.result);
    reader.readAsDataURL(file);
  }

  // Where a click landed, in the picture's own pixels (the picture is shown smaller
  // or larger than it is, so the click is scaled by natural size over shown size).
  function pixelOf(event) {
    const box = image.current.getBoundingClientRect();
    const scale = image.current.naturalWidth / box.width;
    return { x: Math.round((event.clientX - box.left) * scale), y: Math.round((event.clientY - box.top) * scale), near: 12 * scale };
  }

  // Pull a point onto a line that is already there: if it is within a few pixels
  // of the x or the y of a corner or a wall end, it takes that x or y. This is what
  // makes an inner wall end exactly on the outline.
  function lineUp(point, near) {
    const marks = [...corners, ...walls.flatMap((wall) => [wall.a, wall.b])];
    const nearestX = marks.find((mark) => Math.abs(mark.x - point.x) <= near);
    const nearestY = marks.find((mark) => Math.abs(mark.y - point.y) <= near);
    return { x: nearestX ? nearestX.x : point.x, y: nearestY ? nearestY.y : point.y };
  }

  function handleClick(event) {
    const { near, ...clicked } = pixelOf(event);
    setError('');

    if (step === 'outline') {
      if (isClosed) return;
      // A click on the first corner closes the outline.
      const first = corners[0];
      if (corners.length >= 3 && Math.abs(clicked.x - first.x) <= near && Math.abs(clicked.y - first.y) <= near) {
        finishOutline();
        return;
      }
      const point = lineUp(clicked, near);
      setCorners(corners.length === 0 ? [point] : [...corners, squareUp(corners[corners.length - 1], point)]);
    }

    if (step === 'walls') {
      const point = lineUp(clicked, near);
      if (!wallStart) {
        setWallStart(point);
        return;
      }
      setWalls([...walls, { a: wallStart, b: squareUp(wallStart, point) }]);
      setWallStart(null);
    }

    if (step === 'areas') {
      setAreas([...areas, { ...clicked, kind: areaKind, name: kindOf(areaKind).name }]);
    }
  }

  function finishOutline() {
    const closed = closeOutline(corners);
    if (closed.length < 4) {
      setError('An outline needs at least four corners.');
      return;
    }
    setCorners(closed);
    setIsClosed(true);
    setStep('walls');
  }

  // Take back the last thing drawn in the step that is open.
  function handleUndo() {
    if (step === 'outline') {
      setIsClosed(false);
      setCorners(corners.slice(0, -1));
    }
    if (step === 'walls') {
      if (wallStart) setWallStart(null);
      else setWalls(walls.slice(0, -1));
    }
    if (step === 'areas') setAreas(areas.slice(0, -1));
  }

  function handleStartAgain() {
    setCorners([]);
    setIsClosed(false);
    setWalls([]);
    setWallStart(null);
    setAreas([]);
    setStep('outline');
  }

  // The outline is `wide` pixels across and `tall` pixels down. The typed width
  // gives metres per pixel, and the same scale gives the length.
  const xs = corners.map((corner) => corner.x);
  const ys = corners.map((corner) => corner.y);
  const wide = corners.length ? Math.max(...xs) - Math.min(...xs) : 0;
  const tall = corners.length ? Math.max(...ys) - Math.min(...ys) : 0;
  const width = fromBig(Number(across), units); // in metres, whichever unit was typed
  const isWidthOk = across !== '' && !Number.isNaN(width) && width > 0;
  const length = isClosed && isWidthOk && wide > 0 ? (width / wide) * tall : null;

  function handleSubmit(event) {
    event.preventDefault();
    // 1.5 and 20 m, as they come out when typed in the chosen unit
    const smallest = fromBig(toBig(1.5, units), units);
    const largest = fromBig(toBig(20, units), units);
    if (!length || width < smallest || width > largest || length < smallest || length > largest) {
      setError(`The app handles apartments from ${toBig(1.5, units)} to ${toBig(20, units)} ${bigUnit(units)} on each side`);
      return;
    }
    // The ceiling height is not on a plan, so it stays as it was.
    onSave({ ...roomFromTrace(corners, width, walls, areas), height: room.height });
  }

  const hints = {
    outline: isClosed
      ? 'The outline is closed. You can add inner walls and name the areas, or go straight to the width.'
      : 'Click each corner of your apartment in turn. Click the first corner again to close the outline.',
    walls: 'Click the two ends of a wall inside the apartment. Leave a gap where a doorway is.',
    areas: 'Choose a kind of area, then click where it is on the plan.',
  };

  return (
    <div className="scrim" onClick={onClose}>
      <form
        className="dialog dialog--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="trace-title"
        onClick={(event) => event.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <h2 id="trace-title">Trace your floor plan</h2>

        {!picture && (
          <>
            <p className="dialog__body">
              Choose a picture of your floor plan and we’ll help you trace your apartment over it. You can always change the size later.
            </p>
            <div className="dialog__actions">
              <label className="btn btn--primary btn--md btn--fill trace__file">
                Choose a picture
                <input type="file" accept="image/*" onChange={handleFile} />
              </label>
              <Button variant="secondary" fill onClick={() => setPicture(asset('/plan/plan.jpg'))}>
                Use the sample plan
              </Button>
            </div>
          </>
        )}

        {picture && (
          <div className="found">
            <div className="found__photo trace__picture">
              <img
                ref={image}
                src={picture}
                alt="Your floor plan"
                draggable="false"
                onLoad={(event) => setNatural({ w: event.target.naturalWidth, h: event.target.naturalHeight })}
              />
              {/* The drawing lies over the picture and is measured in the picture's own
                  pixels, so a point stays on its wall whatever size the picture is shown at. */}
              {natural && (
                <svg
                  viewBox={`0 0 ${natural.w} ${natural.h}`}
                  onClick={handleClick}
                  role="img"
                  aria-label="Click on the plan to trace it"
                >
                  {isClosed ? (
                    <polygon className="trace__outline is-closed" points={corners.map((corner) => `${corner.x},${corner.y}`).join(' ')} />
                  ) : (
                    <polyline className="trace__outline" points={corners.map((corner) => `${corner.x},${corner.y}`).join(' ')} />
                  )}
                  {walls.map((wall, index) => (
                    <line key={index} className="trace__wall" x1={wall.a.x} y1={wall.a.y} x2={wall.b.x} y2={wall.b.y} />
                  ))}
                  {corners.map((corner, index) => (
                    <circle key={index} className={index === 0 && !isClosed ? 'trace__corner is-first' : 'trace__corner'} cx={corner.x} cy={corner.y} r={natural.w * 0.012} />
                  ))}
                  {wallStart && <circle className="trace__corner is-first" cx={wallStart.x} cy={wallStart.y} r={natural.w * 0.012} />}
                  {areas.map((area, index) => (
                    <text key={index} className="trace__area" x={area.x} y={area.y} fontSize={natural.w * 0.035}>
                      {area.name}
                    </text>
                  ))}
                </svg>
              )}
            </div>

            <div className="plan__side">
              <Segmented
                label="What you are tracing"
                options={[['outline', 'Outline'], ['walls', 'Inner walls'], ['areas', 'Areas']]}
                value={step}
                onChange={(next) => {
                  // inner walls and areas come after the outline is closed
                  if (next !== 'outline' && !isClosed) {
                    setError('Close the outline first.');
                    return;
                  }
                  setStep(next);
                  setWallStart(null);
                }}
              />
              <p className="dialog__body">{hints[step]}</p>

              {step === 'areas' && (
                <div className="trace__kinds" role="group" aria-label="Kind of area">
                  {ROOM_KINDS.map((kind) => (
                    <button
                      key={kind.id}
                      type="button"
                      className={kind.id === areaKind ? 'light__choice is-current trace__kind' : 'light__choice trace__kind'}
                      aria-pressed={kind.id === areaKind}
                      onClick={() => setAreaKind(kind.id)}
                    >
                      {kind.name}
                    </button>
                  ))}
                </div>
              )}

              <div className="dialog__actions">
                <Button variant="white" size="sm" icon="undo" onClick={handleUndo}>
                  Undo
                </Button>
                {step === 'outline' && !isClosed && (
                  <Button variant="white" size="sm" disabled={corners.length < 3} onClick={finishOutline}>
                    Close the outline
                  </Button>
                )}
                <Button variant="white" size="sm" onClick={handleStartAgain}>
                  Start again
                </Button>
              </div>

              <NumberField
                id="trace-across"
                label="Whole apartment, left to right"
                unit={bigUnit(units)}
                value={across}
                error={error}
                onChange={(text) => {
                  setAcross(text);
                  setError('');
                }}
              />
              <p className="plan__result">
                {length
                  ? `Your apartment: ${formatLength(width, units)} × ${formatLength(length, units)}`
                  : 'Read it off the plan, or measure from the left wall to the right wall.'}
              </p>
            </div>
          </div>
        )}

        <div className="dialog__actions">
          <Button variant="secondary" fill onClick={onClose}>
            Cancel
          </Button>
          {picture && (
            <Button variant="primary" fill type="submit" disabled={!length}>
              Use this plan
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

export default PlanTrace;

import { useState, useMemo } from 'react';
import Button from './Button.jsx';
import Icon from './Icon.jsx';
import NumberField from './NumberField.jsx';
import MiniPlan from './MiniPlan.jsx';
import { EXAMPLES } from '../data/examples.js';
import { asset } from '../lib/paths.js';
import { formatRoom } from '../lib/room.js';
import { ROOM_KINDS, kindOf } from '../lib/rooms.js';
import { bigUnit, fromBig, toBig } from '../lib/units.js';
import '../styles/example-room.css';

// The smallest and largest a room may be, in metres.
const LIMITS = {
  width: { min: 1.5, max: 12 },
  length: { min: 1.5, max: 12 },
  height: { min: 2, max: 5 },
};

// Turn a size in metres into the text the three fields hold: metres, or feet when
// Preferences is set to Imperial (toBig in lib/units.js).
function sizeToText(size, units) {
  return { width: String(toBig(size.width, units)), length: String(toBig(size.length, units)), height: String(toBig(size.height, units)) };
}

// The room dialog: what kind of room it is, its name and its size.
// With `entry` it edits that room. Without it, it makes a new one.
// The link under the fields opens the floor plan picker instead.
// A new room can also start from an example (data/examples.js): `onUseExample`
// is called with the example's id when the person presses its Open button.
// `units` is 'metric' or 'imperial'. The room is always saved in metres.
function RoomSetup({ entry, units, onSave, onCancel, onUsePlan, onRemove, onUseExample, onPlain }) {
  const isNew = !entry;
  // Each example with its room made once, so the dialog can show its size, count its
  // pieces and draw its small plan. useMemo keeps the list from being made again on every key press.
  const examples = useMemo(() => EXAMPLES.map((example) => ({ ...example, room: example.make() })), []);
  const start = entry || { name: 'Living room', kind: 'living', size: kindOf('living').size };
  const [kind, setKind] = useState(start.kind);
  const [name, setName] = useState(start.name);
  // The size fields hold text while the person types; we turn it into numbers on save.
  const [form, setForm] = useState(sizeToText(start.size, units));
  const [errors, setErrors] = useState({});

  function updateField(field, text) {
    setForm({ ...form, [field]: text });
  }

  // Picking a kind. If the name is still a kind's own name ("Bedroom"), it follows
  // the new kind. A new room also takes that kind's usual size as a start.
  function pickKind(nextKind) {
    const nameIsDefault = ROOM_KINDS.some((candidate) => candidate.name === name) || name.trim() === '';
    if (nameIsDefault) setName(kindOf(nextKind).name);
    if (isNew) setForm(sizeToText(kindOf(nextKind).size, units));
    setKind(nextKind);
  }

  function handleSubmit(event) {
    event.preventDefault();
    const size = {};
    const nextErrors = {};
    for (const field of ['width', 'length', 'height']) {
      // what was typed, as metres (rounded to the centimetre)
      const typed = Number(form[field]);
      const metres = fromBig(typed, units);
      const { min, max } = LIMITS[field];
      // compared in the unit that was typed, so the limits named in the message are themselves allowed
      if (form[field].trim() === '' || Number.isNaN(typed) || typed < toBig(min, units) || typed > toBig(max, units)) {
        nextErrors[field] = `Enter a ${field} between ${toBig(min, units)} and ${toBig(max, units)} ${bigUnit(units)}`;
      }
      size[field] = Math.min(Math.max(metres, min), max); // 4.9 ft is 1.49 m: saved as the 1.5 m it stands for
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) {
      onSave({ name: name.trim() || kindOf(kind).name, kind, size });
    }
  }

  return (
    <div className="scrim" onClick={onCancel}>
      <form
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="room-setup-title"
        onClick={(event) => event.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <h2 id="room-setup-title">{isNew ? 'Add a room' : 'Room'}</h2>

        <div className="room-kinds" role="radiogroup" aria-label="Kind of room">
          {ROOM_KINDS.map((candidate) => (
            <button
              type="button"
              key={candidate.id}
              role="radio"
              aria-checked={candidate.id === kind}
              className={candidate.id === kind ? 'room-kind is-current' : 'room-kind'}
              onClick={() => pickKind(candidate.id)}
            >
              <Icon name={candidate.icon} size={20} />
              {candidate.name}
            </button>
          ))}
        </div>

        <div className="field">
          <label htmlFor="room-name">Name</label>
          <div className="field__well">
            <input
              id="room-name"
              className="field__text"
              value={name}
              maxLength={24}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
        </div>

        <div className="dialog__fields">
          <NumberField id="room-width" label="Width" unit={bigUnit(units)} value={form.width} error={errors.width} onChange={(text) => updateField('width', text)} />
          <NumberField id="room-length" label="Length" unit={bigUnit(units)} value={form.length} error={errors.length} onChange={(text) => updateField('length', text)} />
          <NumberField id="room-height" label="Height" unit={bigUnit(units)} value={form.height} error={errors.height} onChange={(text) => updateField('height', text)} />
        </div>

        {/* Links under the fields: only for a room that already exists. */}
        {!isNew && (
          <div className="dialog__links">
            <Button variant="secondary" size="sm" icon="image" onClick={onUsePlan}>
              Trace a floor plan
            </Button>
            {/* A room that has its own outline can go back to a plain rectangle. */}
            {entry.size.shape && (
              <Button variant="secondary" size="sm" onClick={onPlain}>
                Back to a rectangle
              </Button>
            )}
            {onRemove && (
              <Button variant="secondary" size="sm" icon="trash" aria-label="Remove this room" title="Remove this room" onClick={onRemove} />
            )}
          </div>
        )}

        <div className="dialog__actions">
          <Button variant="secondary" fill onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="primary" fill type="submit">
            {isNew ? 'Add room' : 'Save room'}
          </Button>
        </div>

        {/* Only when making a new room: furnished examples to open instead of typing a size. */}
        {isNew && onUseExample && (
          <section className="example-room" aria-labelledby="example-room-title">
            <p className="example-room__lead" id="example-room-title">
              Or start from an example
            </p>
            {examples.map((example) => (
              <div key={example.id} className="example-room__card">
                {/* A photo if the example has one, or a small plan drawn from the room itself.
                    alt is empty because the name beside the picture already says what it is. */}
                {example.picture ? (
                  <img className="example-room__picture" src={asset(example.picture)} alt="" />
                ) : (
                  <span className="example-room__picture">
                    <MiniPlan room={example.room.size} pieces={example.room.pieces} />
                  </span>
                )}
                <div className="example-room__words">
                  <h3>{example.name}</h3>
                  <p className="example-room__size">
                    {formatRoom(example.room.size)}, {example.room.pieces.length} pieces
                  </p>
                  <p>{example.words}</p>
                </div>
                <Button variant="secondary" size="sm" aria-label={`Open ${example.name}`} onClick={() => onUseExample(example.id)}>
                  Open
                </Button>
              </div>
            ))}
          </section>
        )}
      </form>
    </div>
  );
}

export default RoomSetup;

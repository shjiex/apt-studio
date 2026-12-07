// The example rooms offered in the "Add a room" dialog, in the order they are shown.
// No React in this file.
//
//   id      a short name for the example, handed back when it is opened
//   name    what the dialog calls it
//   words   one or two sentences about it
//   picture a photo to show beside it, or nothing: then the dialog draws a small
//           plan of the room in its place (components/MiniPlan.jsx)
//   make    a function that gives the room, with its own id each time

import { EXAMPLE_ROOM, exampleRoom } from './exampleRoom.js';
import { collegeApartment, fullLivingRoom } from './moreExamples.js';

export const EXAMPLES = [
  {
    id: 'colour',
    name: EXAMPLE_ROOM.name,
    words: 'We’ve furnished this room based on a photo from the sample moodboard. You can always change it later.',
    picture: EXAMPLE_ROOM.picture,
    make: exampleRoom,
  },
  {
    id: 'full',
    name: 'Full living room',
    words: 'A large living room with a seating group, a dining corner, a desk and wall decor. It shows how much one room can hold while every piece still fits.',
    make: fullLivingRoom,
  },
  {
    id: 'college',
    name: 'College apartment',
    words: 'A small L-shaped studio with a bedroom corner and a bathroom, the kind of place you rent as a student.',
    make: collegeApartment,
  },
];

// Make the example with this id. An id that is not in the list gives the first one.
export function makeExample(id) {
  const example = EXAMPLES.find((entry) => entry.id === id) || EXAMPLES[0];
  return example.make();
}

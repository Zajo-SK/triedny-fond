import { fitSize } from '../../src/data/image'

test.each([
  [4000, 3000, { w: 1600, h: 1200 }],
  [3000, 4000, { w: 1200, h: 1600 }],
  [800, 600, { w: 800, h: 600 }],
  [1600, 1600, { w: 1600, h: 1600 }],
])('fitSize(%d,%d)', (w, h, out) => expect(fitSize(w, h)).toEqual(out))

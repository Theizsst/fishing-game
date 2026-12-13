// species.js — the lake's fish, spots, baits and gear. Pure data, no logic.

export const SPOTS = [
  { id: 'shallows', name: 'The Shallows', x: 330, depthMax: 0.55,
    blurb: 'Thin ice, quick small fish, honest money.' },
  { id: 'pine', name: 'Pine Shadow', x: 640, depthMax: 0.8,
    blurb: 'Roots and shade. Trout patrol the dark water.' },
  { id: 'crack', name: 'The Deep Crack', x: 950, depthMax: 1.0,
    blurb: 'A black seam in the ice. Something old lives under it.' },
];

export const BAITS = [
  { id: 'worm', name: 'Snow Worm', key: '1', cost: 0,
    blurb: 'Free, wriggly, beneath contempt. Fish still eat it.' },
  { id: 'jig', name: 'Glow Jig', key: '2', cost: 60,
    blurb: 'Glows green under the ice. Deep fish cannot resist.' },
  { id: 'spoon', name: 'Silver Spoon', key: '3', cost: 140,
    blurb: 'Flashes like a falling star. Predators strike it hard.' },
];

export const GEAR = [
  { id: 'rod', name: 'Carbon Rod', cost: 90,
    blurb: 'Reels 35% faster. Your arms send thanks.' },
  { id: 'line', name: 'Braided Line', cost: 110,
    blurb: 'Tension builds 30% slower. Fewer heartbreaks.' },
  { id: 'lantern', name: 'Aurora Lantern', cost: 80,
    blurb: 'Its light draws fish to your hole twice as fast.' },
  { id: 'bucket', name: 'Heated Bucket', cost: 70,
    blurb: 'Every catch sells for 25% more, still twitching.' },
];

// depth: preferred band [lo, hi] as a fraction of the water column.
// spots: which holes it visits. fight: 0..1 stubbornness. bite: window seconds.
export const SPECIES = [
  { id: 'perch', name: 'Glass Perch', spots: ['shallows', 'pine'], depth: [0.05, 0.45],
    size: 34, weight: [0.2, 0.9], coins: 8, fight: 0.15, rarity: 10,
    body: '#bfe8ef', belly: '#eefcff', fin: '#5fb6c9', stripe: '#3d8fa8', shape: 'round' },
  { id: 'smelt', name: 'Star Smelt', spots: ['shallows'], depth: [0.0, 0.3],
    size: 26, weight: [0.1, 0.4], coins: 6, fight: 0.08, rarity: 9,
    body: '#d9e6ff', belly: '#ffffff', fin: '#8fb4e8', stripe: '#b9ccf5', shape: 'slim' },
  { id: 'trout', name: 'Ember Trout', spots: ['pine', 'shallows'], depth: [0.25, 0.65],
    size: 52, weight: [0.8, 2.6], coins: 22, fight: 0.38, rarity: 7,
    body: '#7a4a3a', belly: '#f2c49b', fin: '#c96f3f', stripe: '#ffb36b', shape: 'trout' },
  { id: 'pike', name: 'Moon Pike', spots: ['pine', 'crack'], depth: [0.35, 0.8],
    size: 74, weight: [1.8, 5.5], coins: 45, fight: 0.6, rarity: 5,
    body: '#4d6b5d', belly: '#cfd8b8', fin: '#33473c', stripe: '#e8f0c8', shape: 'pike' },
  { id: 'salmon', name: 'Aurora Salmon', spots: ['crack', 'pine'], depth: [0.4, 0.9],
    size: 68, weight: [2.2, 6.8], coins: 70, fight: 0.72, rarity: 4,
    body: '#5d7fa8', belly: '#f4c8d8', fin: '#7fe8c8', stripe: '#a8ffd8', shape: 'salmon' },
  { id: 'catfish', name: 'Frost Catfish', spots: ['crack'], depth: [0.7, 1.0],
    size: 84, weight: [3.5, 9.5], coins: 95, fight: 0.82, rarity: 3,
    body: '#4a4a66', belly: '#9a9ab8', fin: '#33334d', stripe: '#6a6a8f', shape: 'catfish' },
  { id: 'eel', name: 'Snow Eel', spots: ['crack', 'shallows'], depth: [0.55, 1.0],
    size: 92, weight: [1.2, 4.0], coins: 60, fight: 0.66, rarity: 3,
    body: '#e8f2f8', belly: '#ffffff', fin: '#b8d4e4', stripe: '#8fb8cc', shape: 'eel' },
  { id: 'king', name: 'King Under the Crack', spots: ['crack'], depth: [0.75, 1.0],
    size: 128, weight: [9.0, 18.0], coins: 300, fight: 0.97, rarity: 1,
    body: '#2e3a5c', belly: '#c8a84b', fin: '#e8c85a', stripe: '#ffe89a', shape: 'king' },
];

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) || SPECIES[0];
}

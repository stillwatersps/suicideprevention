// The two doors, asked once at the start: "now" (struggling right now) or "learn" (learning, or
// helping someone). The answer is kept in the profile on this phone only, and decides which tools
// Home puts first. It never decides whether crisis help shows: that is on every screen whatever
// the answer. Pure rules, no browser.
export const DOORS = Object.freeze(['now', 'learn']);

// Whatever was stored comes back as a known door or null, never anything else.
export const cleanDoor = (value) => (DOORS.includes(value) ? value : null);

// The tools Home puts first for each door, in order. Each opens the way a tool in tools.js does:
// `push` a screen, `go` a tab, or `legacy` an older section. Their names are words in src/text
// ("door.tool.<id>"). The "now" door is the person's own plan, people, places, and hope box; the
// "learn" door is the website's pages about helping someone else.
export const DOOR_TOOLS = Object.freeze({
  now: Object.freeze([
    { id: 'plan', icon: 'lifebuoy', push: 'plan' },
    { id: 'circle', icon: 'people', go: 'friends' },
    { id: 'places', icon: 'pin', go: 'location' },
    { id: 'hope', icon: 'box', legacy: 'app-hope' },
    { id: 'ride', icon: 'clock', push: 'ride' },
  ].map(Object.freeze)),
  learn: Object.freeze([
    { id: 'helping', icon: 'people', push: 'helping' },
    { id: 'parents', icon: 'people', push: 'parents' },
    { id: 'loss', icon: 'heart', push: 'loss' },
  ].map(Object.freeze)),
});

// The tools for a door, or none when no door was chosen.
export const toolsForDoor = (door) => DOOR_TOOLS[cleanDoor(door)] || [];

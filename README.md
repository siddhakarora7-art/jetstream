# Jetstream

[![A jet banking over the East River at night](game/cover.jpg)](https://siddhakarora7-art.github.io/jetstream/)

### [Play it now](https://siddhakarora7-art.github.io/jetstream/)

Arcade air racing in your browser. Spin the globe, pick a place, and dive from space down to your plane.

- **Three real places:** the Grand Canyon at sunset, the Himalayas at dawn and New York at night, built from real map data
- **A full cockpit** with working screens, plus nose, chase and wide cameras
- **Six rivals**, a time trial against your own ghost, and free flight
- **Take off and land yourself** in free flight, at eight airfields including an aircraft carrier in the Hudson
- **Five planes** to unlock and 36 stars to win

## Controls

| | Keyboard | Controller |
|---|---|---|
| Steer | Arrow keys or WASD | Left stick |
| Boost | Space | A or right trigger |
| Brake | Shift | B or left trigger |
| Barrel roll | Q and E, or double-tap left or right | LB and RB |
| Change view | C | Y |
| Wheels up or down (free flight) | G | X |
| Restart | R | View |
| Pause | Esc | Menu |

On a phone, steer with your left thumb and use the buttons on the right.

Fly low, skim past things, barrel roll and follow close behind rivals to fill your boost. Press boost again when the marker reaches the gold for a bigger one.

**Taking off:** hold boost for full power, keep straight, then climb. Press boost again to tuck the wheels in.

**Landing:** put the wheels down near a runway, hold brake to slow down and follow the pink line. Just above the runway, let go and keep braking. It settles by itself.

## Run it on your computer

You need [Node.js](https://nodejs.org). There is nothing to install.

    node server.mjs

Then open http://localhost:5191. To run the checks: `node --test test/*.test.mjs`

## Where the world comes from

- Mountains and canyons: [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/), from USGS and SRTM height surveys
- New York buildings, streets and shoreline: [NYC Open Data](https://opendata.cityofnewyork.us/)
- Earth by day and night: NASA
- Clouds on the globe: [Solar System Scope](https://www.solarsystemscope.com/textures/), CC BY 4.0, through three.js
- Drawn with [three.js](https://threejs.org), MIT licence

The planes and pilots are made up. Some Midtown rooftops are trimmed and the bridges are raised so you can fly through. The airfields are placed where they fit, not where real ones are.

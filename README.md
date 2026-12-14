# RIVIERA  /  La Corniche

**One Chiron. A 1.6 km coastal loop. No traffic.** Drive the wide right-hander in the afternoon sun, switch to moonlight, or take a run through the covered gallery in the cockpit.

[**Download for Windows x64**](https://github.com/zackmsa777-a11y/Riviera/releases/download/v1.0.0/Riviera-Windows.zip) · [Watch the 30 s drive](https://github.com/zackmsa777-a11y/Riviera/releases/download/v1.0.0/Riviera-Tunnel.mp4) · [Build from source](Docs/BUILD.md) · [All downloads](https://github.com/zackmsa777-a11y/Riviera/releases/tag/v1.0.0)

![The blue Chiron sliding along the coast with the active wing raised and smoke coming off the rear tyres](Docs/Images/slide.webp)

[**From first build to release**](Docs/DEVELOPMENT.md) · [Physics and rendering](Docs/ENGINEERING.md) · [Laptop benchmarks](Docs/PERFORMANCE.md) · [Three recorded drives](Docs/DRIVES.md)

## Get behind the wheel

Extract the whole Windows ZIP, read the [player terms](PLAYER-TERMS.txt) and open **Riviera.exe**. The game runs locally. Keep the Engine and Riviera directories beside the executable. The download is an unsigned independent build. Check its SHA-256 against the release checksums.

Press **Enter** to drive. For a rolling start, press **3** and take over with throttle or steering when you come out of the gallery. The speed, heading and tyre state carry through the handoff.

| At the title | What happens |
| --- | --- |
| **1** Coast Run · 30 s | Rev and launch, catch two slides, orbit the car and cross into night from the cockpit. |
| **2** Crash Test · 20 s | Brush the rail, recover, then miss a braking point. Watch the second impact and the damaged bodywork. |
| **3** Tunnel Run · 30 s | Stay in chase view through the gallery, exit into sunlight and slide around the first corner. |

The three drives run in the game. [Footage.h](Source/Riviera/Footage.h) feeds steering, pedals and handbrake commands into the same solver you drive. [Showcase.cpp](Source/Riviera/Showcase.cpp) keeps demonstration runs off your records.

| Control | Keyboard | Xbox-style pad |
| --- | --- | --- |
| Throttle, brake and reverse | W / S | RT / LT |
| Steer and handbrake | A / D and Space | Left stick and A |
| Camera and look back | C / Q | Y / LB |
| Golden hour or night | N | X |
| Stability assist | V | D-pad down |
| Manual mode and shifts | G then E / X | RB then D-pad right / left |
| Repair and rejoin | Backspace | View |
| Photo mode | Tab | Left stick click |

**Try this first.** Hold W, start turning right around 80 km/h and pull the handbrake for half a second. Release it, countersteer briefly and unwind the wheel. A clean catch banks the slide. A hit cancels it. For a standing rev, hold Space and W, then release W to hear the exhaust pop.

[Full controls and photo mode](DRIVE.txt) · [Tour all three drives with telemetry](Docs/DRIVES.md) · [Crash test video](https://github.com/zackmsa777-a11y/Riviera/releases/download/v1.0.0/Riviera-Crash.mp4)

[![The Chiron leaving the gallery in a four-second excerpt from the game](Docs/Images/run.webp)](Docs/DRIVES.md)

**Tunnel Run** · [Watch all 30 seconds](https://github.com/zackmsa777-a11y/Riviera/releases/download/v1.0.0/Riviera-Tunnel.mp4) · 200.9 km/h peak · 40.94 m drift · [See the driver inputs](Docs/DRIVES.md)

## Inside the car

| | |
| --- | --- |
| ![Front view showing four LED modules on each side](Docs/Images/front.webp) | ![Chiron rear three-quarter view showing the side arc, wheels and coastal reflections](Docs/Images/profile.webp) |
| Four optical modules per side, projection lenses and front intakes | Clear coat, carbon weave, brake hardware and a moving airbrake |
| ![Cockpit under the gallery roof](Docs/Images/cockpit.webp) | ![Night-time exhaust flames at the rev limiter](Docs/Images/afterfire.webp) |
| Steering hands, live gauges and a rear-view mirror | The same firing event drives afterfire light and sound |

## How it works

- **Four contact patches at 180 Hz.** Follow the forces from wheel torque to steering response in [DriveModel.cpp](Source/Riviera/DriveModel.cpp). The handbrake acts on the rear wheels. A tyre spending its grip on braking has less left to turn.
- **Impact and recovery.** The rail yields, the chassis pitches and wheels unload. A heavy hit can leave a flat, skew the steering and reduce power. [ChassisResponse.h](Source/Riviera/ChassisResponse.h) models the motion. [Deform.hlsl](Tools/Deform.hlsl) folds the panels.
- **A moving reflection of the coast.** The game samples nearby views of the road from a day and a night survey. The shader uses depth to shift reflected features as the car moves. [See the projection math](Tools/RoadLight.hlsl).
- **A 48 kHz stereo motor.** A procedural source blends recorded loops, engine orders, turbo load, tyres, air, impact and scrape layers. This is a W16 interpretation built from several sources. [Read the mixer](Source/Riviera/ChironMix.h).

[Source map and asset pipeline](Docs/BUILD.md) · [Live recording tools](Tools/Film.ps1) · [Tyre tests](Tools/Tyres.cpp)

## On a 4 GB laptop GPU

![Chase camera on the sunlit road](Docs/Images/coast.webp)

The Windows release averaged **71.67 fps in chase view** and **71.19 fps in the cockpit** on a GTX 1650 Ti, Ryzen 5 4600H and 32 GB of RAM. Those are timed, offscreen 1080p laps at adaptive internal resolution. The last 100 metres were heavier, averaging about 59 fps. Press **T** to see your frame rate and render scale.

[View the raw results](Docs/Tests/TrialRelease.txt) · [Explore the frame-time chart](Docs/PERFORMANCE.md) · [Reproduce the tests](Tools/CheckBuild.ps1)

![Moonlit version of the same corner](Docs/Images/night.webp)

## Project and credits

Riviera is a single-player Unreal Engine 5.9 C++ project built with OpenAI Codex. The screenshots above are from the game. Tunnel Run was captured from the release project. Coast Run and Crash Test show earlier development builds. All three in-game drives use the current simulation.

The 2017 Chiron model is by **Bob Kimani (Kimz Auto)**, shared by apexmesh, adapted by 1337Impact and further modified for Riviera. The vehicle and its adaptations are **CC BY-NC**. This is an independent, noncommercial fan project. Bugatti and Chiron belong to their respective owners. There is no affiliation with Bugatti, Epic Games or any racing game studio.

[Full credits, source links and changes](CREDITS.txt) · [Asset provenance and use](Docs/CREDITS.md) · [Player terms](PLAYER-TERMS.txt)

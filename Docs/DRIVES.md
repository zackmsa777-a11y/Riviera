# Three drives, frame by frame

[Home](../README.md) · [Driving model](ENGINEERING.md) · [Test methodology](PERFORMANCE.md)

Select a demonstration at the title screen. You can take over with either steering or throttle. These traces follow the uninterrupted demonstrations. [Footage.h](../Source/Riviera/Footage.h) supplies the commands. [InputMovie.cpp](../Tools/InputMovie.cpp) links the same solver outside Unreal and writes a row after every three 180 Hz steps. One row corresponds to 1/60 s of driving.

## 3 · Tunnel Run

[Download the current 30-second run](https://github.com/zackmsa777-a11y/Riviera/releases/download/v1.0.0/Riviera-Tunnel.mp4) · [Game recording](Tests/TunnelRun.csv) · [Standalone simulation](Tests/Tunnel.csv) · [Verification report](Tests/TunnelRunCheck.txt)

![The Chiron exiting the covered gallery into low sunlight](Images/run.webp)

![Route travelled, speed, throttle, braking and handbrake during Tunnel Run](Images/Tunnel.svg)

This run starts 349 metres before the lap line. The camera stays behind the car from the launch through the exit into direct sunlight. The gallery gives the headlights, shadows, exhaust, reflection survey and exposure response a workout at the same time.

| Video time | Frame | Event |
| ---: | ---: | --- |
| 6.28 s | 377 | The car reaches the shaded approach at 145.6 km/h. |
| 8.07 s | 484 | Peak speed of 200.9 km/h. |
| 11.00 s | 660 | The partial lap crosses the line. The station coordinate wraps to zero. |
| 12.52 s | 751 | The rear wheels begin braking at 132.1 km/h. |
| 13.12 s | 787 | The driver releases the handbrake and applies opposite lock. |
| 13.38 s | 803 | Slip peaks at 35.92° as the car continues to rotate. |
| 14.45 s | 867 | The solver records a recovered slide of 40.94 m. |

The game travelled 983.5 metres with zero contacts. [Verify.py](../Tools/Verify.py) decoded 1,800 video frames. It checked presentation timestamps and matched game state to the standalone run, including gear, handbrake, slip, steering, engine speed and position. It also compared decoded 48 kHz stereo samples to the direct mix at zero lag. Both traces use the same physics implementation. This checks recording and integration. The project has no physical Chiron measurements for comparison.

## 1 · Coast Run

[Development capture](https://github.com/zackmsa777-a11y/Riviera/releases/download/v1.0.0/Riviera-Coast.mp4) · [Current simulation](Tests/Movie.csv)

![Coast Run route and pedal traces](Images/Movie.svg)

At the start, the handbrake holds the car while the engine revs. The first corner is a useful lesson in timing. At 4.55 s the driver pulls the handbrake, then releases it at 5.08 s and reverses steering. At 6.68 s the first slide has banked 41.4 m. The camera swings forward along the car, then cuts to the cockpit. At 16.22 s night begins to fall. A second, faster slide sets a 48.4 m best.

## 2 · Crash Test

[Development capture](https://github.com/zackmsa777-a11y/Riviera/releases/download/v1.0.0/Riviera-Crash.mp4) · [Current simulation](Tests/Impact.csv)

![Crash Test route, three impacts, speed and pedal traces](Images/Impact.svg)

The red dots mark contacts. The first is a shallow scrape. A 4.95 m/s closing speed knocks the car from 98.59 to 92.01 km/h and deflects the barrier. At 12.85 s the car reaches 248.16 km/h and the driver pulls the handbrake for a turn that comes too late.

At frame 841, about 14.02 s in, the car hits with a closing speed of 34.34 m/s. The total speed drops from 224.31 to 141.44 km/h. Some momentum remains along the rail. The chassis lifts, lands and makes another contact at frame 905. The spin crosses the slip threshold repeatedly. The best drift remains zero because the car never recovered a clean slide.

The Coast Run and Crash Test videos predate the last handling and lighting pass. Their plots use the current solver. Use the title-screen demonstrations to reproduce the current traces.

## Reading the data

The plot on the left highlights the driven part of the centreline. It does not include lateral displacement. On the right, the top trace is speed. The lower traces are control commands. Each coloured segment begins and ends at zero input. The handbrake is a switch. Pedal values vary continuously.

- **s** is distance along the 1,600 m loop in metres. **lane** is sideways displacement in metres. **heading** is the car's yaw relative to the road in degrees. **slip** is signed lateral slip angle in degrees.
- **gas**, **brake** and **hand** are input commands. **turn** ranges from −1 to +1. **gear** is selected gear and **rpm** is engine speed.
- **hits** counts contacts. **closing** is the last impact's closing speed in m/s. **rise** is vertical chassis displacement in metres. **fl**, **fr**, **rl** and **rr** are normal-contact factors.
- **drift** is the live slide distance in metres. **bank** is the solver's running best in this isolated test. The live demo keeps the player's records separate.

To reproduce the plots after installing Content, run `Tools/Prove.ps1`. Copy Movie.csv, Impact.csv and Tunnel.csv from Testing to Docs/Tests, then run `python Tools/DriveCharts.py`.

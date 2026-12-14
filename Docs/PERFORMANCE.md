# Where the frame time goes

[Overview](../README.md) · [Engineering tour](ENGINEERING.md) · [Reproduction steps](BUILD.md)

**The slowest stretch was the approach to the start line.** In an early build the internal scale was still 100% near the end of the night lap. The last 100 metres averaged 48.96 fps in chase view and 45.86 fps in the cockpit. With the release settings those sections averaged **58.60** and **59.51 fps**. The scale averaged 86.1% and 87.4% there.

![Two traces of mean frame time and internal resolution around the 1.6 km loop, with the night half shaded](Images/frame-time.svg)

Each point is the arithmetic mean for one 25 m section. The dashed line is the 16.67 ms budget for 60 fps. Lower frame times are better. [Regenerate the chart](../Tools/FrameChart.py) with Python 3 from the published CSVs.

## Release hardware and method

- GeForce GTX 1650 Ti with 4 GB VRAM, Ryzen 5 4600H, 32 GB system RAM.
- Windows x64 Shipping build, DirectX 11, 1920 × 1080 offscreen window, Adaptive preset, game audio active. The tests launched the executable extracted from the release ZIP.
- [TestWheel.h](../Source/Riviera/TestWheel.h) generates control inputs from curvature and lane error. [DriveTests.cpp](../Source/Riviera/DriveTests.cpp) records wall-clock intervals after warm-up and turns on night lighting after 800 m. Each measured lap took 55.85 simulation seconds and had no barrier contacts.
- The measurements include game-thread frame intervals. They do not measure input latency, monitor presentation, battery life, VRAM use or a guaranteed minimum on other machines. This is one measured lap per camera. Downloadable gameplay uses a separate fixed simulation clock.

| Run | Frames | Mean fps | p95 ms | p99 ms | Slowest ms | Mean scale |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Chase](Tests/NativeRelease.csv) | 4,004 | 71.67 | 16.75 | 17.86 | 22.07 | 96.6% |
| [Cockpit](Tests/CabinRelease.csv) | 3,977 | 71.19 | 16.98 | 18.43 | 21.41 | 96.8% |

| View | Day fps | Night fps | Last 100 m fps | Frames over 33.3 ms |
| --- | ---: | ---: | ---: | ---: |
| Chase | 73.54 | 69.70 | 58.60 | 0 |
| Cockpit | 72.33 | 69.99 | 59.51 | 0 |

Calculate mean fps as 1000 divided by the average frame interval in milliseconds. For the final segment, filter to rows where **s ≥ 1500**. Compare the [early chase](Tests/NativeH.csv) and [early cockpit](Tests/CabinH.csv) traces with the [intermediate run](Tests/TrialJ.txt) and [release report](Tests/TrialRelease.txt). Geometry, lighting and adaptive logic all changed across builds. The comparison does not isolate any one change.

## What the renderer spends and saves

| Choice | Benefit | Cost or compromise |
| --- | --- | --- |
| DX11, temporal AA and upsampling | Runs on the target laptop. The player can trade internal resolution for time. | Fine moving detail can soften at lower scale. |
| Two surveys at 200 stations each | Per-pixel reflection projection without rendering six new views per frame | 600 MiB of uncompressed CPU data, approximate parallax and periodic uploads |
| Instanced roadside geometry, scan LODs and distance culling | Reuse common objects and simplify distant rock and foliage meshes | Detail transition can be visible as a tree approaches. |
| Three shadow cascades with 2048 limit on Adaptive and High | Keeps dynamic car, tree and rail shadows near the driver | Distant shadows have less definition. Performance uses two cascades with a 1024 limit. |
| Cockpit mirror at up to 28 Hz, or 18 Hz on Performance | Reduces the cost of a second live view | Mirror motion can lag the main camera. |
| Streaming pool configured at 1100 MB | Limits the streaming texture budget | This is one pool within total graphics memory usage. |

[DefaultEngine.ini](../Config/DefaultEngine.ini) holds the renderer defaults. [Controls.cpp](../Source/Riviera/Controls.cpp) applies runtime presets. High uses 100% internal resolution and higher screen-space reflection quality. Performance holds 69%, turns off screen-space reflections and reduces shadow and occlusion costs. Press **T** while driving to inspect the current values.

### How Adaptive reacts

[RivieraDrive.cpp](../Source/Riviera/RivieraDrive.cpp) starts at 85%. Roughly every 0.55 seconds it measures rate and counts frames longer than 18.45 ms. The control window caps a single time contribution at 34 ms. Raw benchmark measurements retain the full interval.

- Fall below 60.8 fps, or exceed the frame budget on more than one quarter of the samples, and the scale drops by 4, 7 or 10 points depending on severity. The minimum is 63%.
- Sustain 70 fps or better with fewer than 10% slow samples for four consecutive windows and the scale climbs four points, up to 100%. This delay suppresses oscillation.
- On a busy machine the scale can reach its floor. One earlier chase run with a second game instance active averaged 53.51 fps at 63%. Close duplicate instances before comparing results.

### Audio under a deliberately stalled game thread

The separate [stall run](Tests/StallRelease.csv) measured 145.7 ms between game frames during an intentional pause. The procedural audio callback advanced by **7,168 stereo frames**, about 149 ms in 512-frame blocks. The difference reflects block boundaries. In the two normal laps, the highest observed callback time was 0.954 ms. The source stream contained zero silent 10 ms blocks. This verifies source generation before the operating system and output device.

## Test coverage

| Evidence | What was checked |
| --- | --- |
| [Keyboard](Tests/KeysRelease.txt) · [Controller](Tests/PadRelease.txt) · [Pointer](Tests/PointerRelease.txt) · [Replay](Tests/ReplayRelease.txt) | 28 + 15 + 20 + 28 assertions using simulated inputs through the native controller and menu paths |
| [Driver feedback](Tests/Feedback.log) | 4,800 simulation frames of motor envelopes, with no physical controller activated |
| [Tyres](Tests/Tyres.log) | 1,444,184 contact evaluations, including 18,940 unloaded evaluations returning zero grip and force |
| [Rebounds](Tests/Rebounds.log) | 250,000 barrier states, 122,040 impacts and a maximum measured kinetic energy ratio of 1.0 |
| [Solver](Tests/physics.log) · [Laps](Tests/laps.log) | 360,000 randomized steps, 208 impact and repair cases, catch tests across frame rates and full laps at several speeds |
| [Driver inputs](Tests/Handling.log) | 2,025 uncorrected-path input combinations per assist mode, including countersteer timing and brake-distance tests |

Run the [build and verification steps](BUILD.md) to collect fresh results. The CSV files contain lap and engine timing only.

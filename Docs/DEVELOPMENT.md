# Making the first corner

[Overview](../README.md) · [Code behind these shots](ENGINEERING.md) · [Performance trade-offs](PERFORMANCE.md)

![The opening shot with the first Unreal lighting setup](Images/Development/1-Dynamic_00_Sun.webp)

*The first Unreal build. The sun catches almost the whole left lane. The roof and engine covers read as one bright surface.*

![Final opening shot](Images/coast.webp)

*The release project at the same starting station. The rail shadow crosses the asphalt, the left side opens to the water and the engine sits in two dark recesses.*

## Keep the road wide

The brief called for one car and enough room to slide. Tightening the road would have filled the image with scenery but taken away recovery space. Instead, the road stayed 15.5 metres wide. Moving the camera, shaping the crest and changing the near lamp, cliff and foliage positions made the bend legible earlier.

| Fourth visual pass | Eighth visual pass |
| --- | --- |
| ![New parapet and roadside lamp](Images/Development/4-Dynamic_00_Sun.webp) | ![Longer rail shadows, varied cliff profile and tree canopy](Images/Development/8-Dynamic_00_Sun.webp) |

An editor-only [lighting study](../Source/Riviera/Study.cpp) moved a real pine through 24 positions and tested three sun directions. The captured frames showed where the shadow would fall and how the coast would reflect in the car. The selected transform lives in [Parasols.cjs](../Tools/Parasols.cjs). The editor experiment is excluded from normal play.

| Before the final lighting pass | Release |
| --- | --- |
| ![Dark branch shadow across the left lane](Images/Development/14-Dynamic_00_Sun.webp) | ![Sunlit left lane with separated rail shadow](Images/coast.webp) |

The branch silhouette was attractive on its own, but it swallowed the rail shadow and hid the asphalt texture. Shifting the pine recovered the light while leaving the car's contact shadow intact. The lamp also gained a curved neck, separate emitter and recessed housing.

## Check the body from more than one direction

| First Unreal build | Release |
| --- | --- |
| ![Initial front fascia and headlights](Images/Development/1-Photos_337.webp) | ![Changed intake, optics and surface reflections](Images/front.webp) |

The early headlight was a solid white shape. The current shader separates the running-light perimeter, dark bezel and hot projection lens in each module. The door carries a reflection of the nearby rock wall. A wider sampling cone softens its strongest distortion where the sheet metal turns into the intake. Photo mode can separate the car from the cliff with depth of field.

## Make the hands and mirror agree

| First Unreal build | Release |
| --- | --- |
| ![Early dashboard with an empty wheel](Images/Development/1-Dynamic_810.webp) | ![Gloves and working rear-view mirror](Images/cockpit.webp) |

The gallery is an effective mirror test. As the car enters, the reflection needs to pick up columns and overhead light strips. The rear camera's pitch was adjusted there. The cockpit also gained gloved hands, stitched cuffs and sleeves. Left and right steering locks were inspected separately to check how the fingers meet the rim.

## Let the road show through the smoke

| Earlier drift | Release drift |
| --- | --- |
| ![Dense white smoke obscures the wheels](Images/Development/4-Dynamic_536.webp) | ![Separate translucent trails and visible countersteer](Images/slide.webp) |

Both frames use the same point in the automated input test. The handling evolved, so the exact speed and angle vary. The current solver measures slip and ground load per tyre. The effects respond at each contact patch. That lets the driver see the wheel angle, the two marks and the brief exhaust burst through the smoke.

## Light the road at night

| First Unreal build | Release |
| --- | --- |
| ![Cool glare with little separation between the car and the road](Images/Development/1-Dynamic_01_Night.webp) | ![Blue moonlight, reflected lane lights and headlights](Images/night.webp) |

The night version uses a separate lighting survey, a moving path of reflections on the sea and warm pools under the street lamps. The rear light has a bright central guide and a darker red jacket. Its brake state and damaged segments are driven independently. Moving the car between lamps makes a better test than inspecting one stationary image.

## How the passes were judged

OpenAI Codex built and tested the project in response to a player's evolving brief. The early geometry pipeline used Three.js tooling. The release game runs as a native Unreal C++ application. The working loop combined fixed-camera game renders, independent AI critiques, controlled input experiments, recorded telemetry and timings from the target laptop.

The visual reviews compared an opening still with an original visual target. They disagreed even on similar frames. The screenshots here let you inspect the progression directly. For handling and performance, the repository includes [replay traces](DRIVES.md) and [measurements](PERFORMANCE.md).

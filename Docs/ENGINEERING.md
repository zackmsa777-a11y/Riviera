# Engineering tour

[Home](../README.md) · [Frame times](PERFORMANCE.md) · [Build and authoring](BUILD.md)

![The car framed by limestone in photo mode](Images/front.webp)

## What happens when you pull the handbrake

[Controls.cpp](../Source/Riviera/Controls.cpp) reads the active input device. The solver receives throttle, service brake, steering and a handbrake switch. Time accumulates between rendered frames. At 60 fps, the solver normally advances three times before the next image. Each update takes 1/180 of a second.

[DriveModel.cpp](../Source/Riviera/DriveModel.cpp) solves four wheels. Each wheel sees a different ground velocity because of yaw, its distance from the centre and its steering angle. Longitudinal and lateral load transfer redistribute the available grip. The shoulder, tyre damage and loss of contact modify it again.

1. The drivetrain requests torque at the front and rear axles. Braking changes the bias. Gear changes interrupt torque.
2. Each wheel uses the last slip ratio, angular inertia and rolling speed to solve longitudinal tyre force. Thirteen bisection iterations keep wheel speed stable near zero. The handbrake adds rotor drag only at the rear.
3. The remaining lateral capacity is the square root of the squared grip limit minus squared longitudinal force. Lateral force relaxes over time and is clipped to that remaining capacity.
4. The solver transforms wheel forces into the vehicle frame. The unequal moment arms and left-right force differences produce yaw. Velocity rotates with the chassis so a spin can carry the car sideways.
5. Stability assistance adds yaw damping and modifies the available steering lock and response during a slide. **V** lets you compare the two calibrations.

[Handling.cpp](../Tools/Handling.cpp) runs an open-loop experiment. A 0.5 s handbrake pull is followed by either 0.472 s of opposite lock or no corrective steering. There is no route follower in this experiment.

| Assist | Correction | Peak slip | Outcome |
| --- | --- | ---: | --- |
| On | Opposite lock | 30.1° | Caught, 18.5 m banked |
| On | None | 33.9° | Hit the rail, 0 m banked |
| Off | Opposite lock | 35.3° | Caught, 20.3 m banked |
| Off | None | 85.4° | Spin and rail contact, 0 m banked |

[Full sweep](Tests/Handling.log) · [Tyre contact checks](Tests/Tyres.log)

## What breaks when you miss the corner

![A damaged car spinning back across the road](Images/impact.webp)

The road wraps after 1,600 metres. Position along the centreline, lateral offset and heading relative to the road describe the car's pose. The road is 15.5 metres wide. [DriveModel.h](../Source/Riviera/DriveModel.h) tests the rounded body against both boundaries. Impact speed normal to the wall matters. A grazing contact at speed can scrub the side and leave substantial forward motion. A square hit can reduce engine power, upset wheel alignment and compress the suspension.

[ChassisResponse.h](../Source/Riviera/ChassisResponse.h) tracks heave, pitch, roll, airborne motion, landing and four yielding rail sections. [Armco.hlsl](../Tools/Armco.hlsl) renders the local rail deflections. [Deform.hlsl](../Tools/Deform.hlsl) adjusts panel vertices. [Strike.hlsl](../Tools/Strike.hlsl) controls abrasion. [surfaces.py](../Tools/surfaces.py) builds material graphs including dent normals, light failures and cracked lenses. Cosmetic and mechanical responses share the same contact state.

After a hit, the drift counter stays disarmed until the tyres settle. This prevents the spin itself earning a record. Backspace resets damage near the current station and marks the lap dirty. R returns to the start. These are tuned game dynamics. There is no full soft-body crash model or manufacturer telemetry.

## Getting sunlight to move across the paint

![Side arc, body seams and reflected water](Images/profile.webp)

The road is short enough to survey every eight metres. [Reflections.cpp](../Source/Riviera/Reflections.cpp) hides the car and captures six 256 × 256 faces at each of 200 stations twice, once per lighting condition. Each face has a small overscan margin. RGB encodes log radiance. Alpha stores the square root of inverse radial distance, giving nearby objects more precision.

At runtime the car carries the two nearest stations for both lighting states. Crossing a station boundary replaces one pair of textures. [RoadLight.hlsl](../Tools/RoadLight.hlsl) projects the ray back toward nearby surfaces, interpolates between stations and blends day into night. The door uses a wider sampling cone to soften depth edges on its strongly curved intake. Gloss, flake, clear coat and the underlying pigment have separate contributions.

This design trades disk and system memory for render time. The surveys use **600 MiB** uncompressed. Their four active 768 × 512 BGRA images total **6 MiB** of texture pixels before driver overhead. A change to nearby static scenery needs a new survey. Reflections of objects moving between survey points are approximate.

## Building the coast

![Chase view through the gallery](Images/gallery.webp)

- [Geometry.cjs](../Tools/Geometry.cjs) supplies the centreline, pose transforms and mesh primitives. The authoring tools use metres and write Unreal positions in centimetres. [Mesa.cjs](../Tools/Mesa.cjs) fits the opening crest to the running surface.
- [Relief.py](../Tools/Relief.py) constructs the rock face using a scanned normal field. [Parasols.cjs](../Tools/Parasols.cjs) grows pine limbs and crowns. [Seafront.cjs](../Tools/Seafront.cjs) places lamps, flowers, trees and road furniture. [Clearance.py](../Tools/Clearance.py) checks roadside geometry against the route.
- [Atmosphere.hlsl](../Tools/Atmosphere.hlsl) layers distant coastal panoramas and high cirrus over moving wave highlights. The far hills use generated imagery with slow parallax. The gallery, road and nearby cliffs are geometry.
- [Lighting.cpp](../Source/Riviera/Lighting.cpp) controls headlight beams, brake reflections and the flash under the exhaust. [DriveTests.cpp](../Source/Riviera/DriveTests.cpp) also contains the runtime exposure transition through the covered gallery.

## What you can hear

![Tail illumination and exhaust burst at night](Images/afterfire.webp)

[Motor.py](../Tools/Motor.py) and [OnLoad.py](../Tools/OnLoad.py) prepare loops and transients. [ChironMix.h](../Source/Riviera/ChironMix.h) blends engine orders with retuned recordings, driveline, turbo, wind, road and impact layers. Individual tyre channels respond to load and slip. A shift, sudden throttle lift or limiter event sets the flame envelope in the solver. That same event reaches [FX.cpp](../Source/Riviera/FX.cpp), the lighting and the sound generator.

[Stereo.cpp](../Source/Riviera/Stereo.cpp) publishes vehicle state through a triple buffer. The audio callback can keep generating samples while the render thread is busy. The benchmark records the game's own source stream. It does not use a microphone.

## Details behind the wheel

![Cockpit, hands and mirror under the gallery lights](Images/cockpit.webp)

[Pilot.cjs](../Tools/Pilot.cjs) constructs the driver geometry. [Cockpit.cpp](../Source/Riviera/Cockpit.cpp) updates the interior. [CameraRig.cpp](../Source/Riviera/CameraRig.cpp) handles chase motion, orbit, camera cuts and framing. [Photo.cpp](../Source/Riviera/Photo.cpp) freezes the simulation and adds lens controls. [Overlay.cpp](../Source/Riviera/Overlay.cpp) draws the dashboard, route, title and menus.

[DriverFeedback.h](../Source/Riviera/DriverFeedback.h) separates heavy impacts and shift pulses from higher-frequency slip and surface effects. [Driver.cpp](../Source/Riviera/Driver.cpp) stores local preferences and clean records with a checksum and a temporary file. Tests use a different profile. A demonstration preserves the driver's records even if it crosses the line.

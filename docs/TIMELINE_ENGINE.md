# Timeline engine

Pure timeline compiles clips: start[0]=0, end[i]=start[i]+duration[i], start[i+1]=end[i]-transition[i].duration. Total is last end. Visual intervals are half-open; exact total retains final frame. Incoming overlap starts at opacity 0 and reaches opacity 1 as outgoing ends. Captions and primary scene metadata switch at midpoint. frameAt clamps time and binary searches clip starts; same time gives same frame independently of prior playback. Optional 2D scale eased via cubic smoothstep.

Transport accepts injected monotonic seconds, with a time/clock anchor. Play, pause, seek, stop, rate and end are deterministic; audio sync reanchors at sampled time without integrating drift. Cinema rAF is a sampling mechanism, not the clock; delayed callbacks and background tabs catch up. Loop is a player option. Chapters currently scene navigation, not authored chapter groups.

See tests/timeline.test.ts and tests/transport.test.ts for boundaries, illegal schemas, arbitrary seek, range and hidden interval behavior. Integer millisecond/frame quantization may be needed for future frame-accurate edit/export; current seconds-based film behavior must remain stable.

# ADR 0001 — Photographic core before spatial engines

Accepted for GENESIS 1. Pure strict v1, seconds-based timeline independent of React; two-layer DOM renderer; user-triggered native audio currentTime authoritative with monotonic fallback. Avoid heavyweight GPU and external models until camera capabilities and fallback semantics are tested. This preserves project interchange and deterministic seeking while minimizing risk. Reassess audio/renderer interfaces for multi-track and spatial milestones; document exact coordinate units and raw-import validation.

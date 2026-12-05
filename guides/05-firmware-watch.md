# Firmware watch — official T9 support & vendor updates

Run:

```bash
make fw-watch
node bin/mesh.mjs fw watch
```

This checks what we know today:

- **thinknode_m1**: meshcore v1.19.0 (pinned, upstream) — current. Meshtastic has no per-device uf2 (generic nrf52840 only).
- **gat562_t9**: upstream Meshtastic manifest has **no** `gat562_t9`; upstream MeshCore has **no** T9 build. Vendor path: MTools Tec `gat562_t9` (Meshtastic, v2.8.1.0dfd97d, active) or WhisperOS (MeshCore with keypad).

To check for official upstream T9 support later, re-run `make fw-watch` after updating the device registry in `tools/lib/device.mjs`. When upstream adds `gat562_t9` to its manifest, add it here and `make` will pull it into `builds/firmwares/gat562_t9/`.

The `fw-watch` target is intentionally thin — it documents the current matrix so you don't have to re-research it offline.

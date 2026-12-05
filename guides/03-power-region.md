# Power, region, and operating mode

Set the knobs that matter for off-grid use:

```bash
# UK: EU_868, max legal power, client mode (default)
make config-set DEVICE=m1 POWER=22 REGION=EU_868 MODE=client

# Same device as a standalone repeater
make config-set DEVICE=m1 POWER=22 REGION=EU_868 MODE=repeater

# US region (if you're stateside)
make config-set DEVICE=m1 POWER=22 REGION=US_915 MODE=client
```

`make config-set DEVICE=m1 POWER=N REGION=REG MODE=MODE` maps to:

```
meshtastic --set lora.region=REG --set lora.tx_power=N
```

Values:
- `POWER`: integer 0–30 dBm. 22 = max legal for EU868. Lower = longer battery life.
- `REGION`: `EU_868` (UK/EU) or `US_915` (US).
- `MODE`: `client` (default) or `repeater`.

No serial port? Plug in the device and re-run `make device-list`. Dry-run available: add `--dry-run` to the underlying `node bin/mesh.mjs config-set ...` call.

See `guides/04-cli-reference.md` for the full meshtastic / meshcore CLI cheat sheet.

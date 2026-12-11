# ANIMATION_REFERENCE - characters

30 fps, in-place (no root motion; hips bob only). Clip names are exact. Loops have a duplicated end frame.

## player.glb

| Clip | Duration | Loop | Gameplay use | Notes |
|---|---|---|---|---|
| `Idle` | 2.00 s | loop | Standing still / no input |  |
| `Walk` | 0.90 s | loop | Moving at normal speed | in-place speed match ~1.04 m/s (timeScale = speed/1.04) |
| `Run` | 0.60 s | loop | Sprinting | in-place speed match ~3.17 m/s |
| `Aim` | 1.00 s | loop | Pistol raised, aim mode held |  |
| `Shoot` | 0.40 s | one-shot | Fire (layer over Aim; ends back in Aim pose) |  |
| `Reload` | 2.00 s | one-shot | Reload, 2.0 s (matches ~2 s game reload) |  |
| `Hit` | 0.50 s | one-shot | Damage flinch |  |
| `Death` | 1.67 s | one-shot | Death; clamp on last frame (lies on back) |  |

## zombie.glb

| Clip | Duration | Loop | Gameplay use | Notes |
|---|---|---|---|---|
| `Idle` | 3.00 s | loop | Standing / not alerted |  |
| `Wander` | 1.60 s | loop | Patrol / wander | in-place speed match ~0.40 m/s (left stride longer: limp) |
| `Chase` | 0.80 s | loop | Pursuing the player | in-place speed match ~1.55 m/s |
| `Attack` | 1.00 s | one-shot | Melee strike; apply damage at ~0.43 s (frame 13) |  |
| `Hit` | 0.50 s | one-shot | Damage flinch |  |
| `Death` | 1.73 s | one-shot | Death; clamp on last frame (face down) |  |

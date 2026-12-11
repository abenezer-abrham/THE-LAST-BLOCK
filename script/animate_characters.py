"""Procedural character animation (in-place, 30 fps). Every clip is baked to its own Action and
pushed to an NLA track with the EXACT clip name so the glTF exporter ('NLA_TRACKS') emits it.

Pose language: pose = {bone: (rx, ry, rz) degrees about ARMATURE axes, "_loc": (x, y, z) hips offset}.
Rotations are converted to each bone's local space, so bone roll never matters.
Sign cheat-sheet (character faces -Y, left = +X):
  hanging limbs (arms/legs, point down): -rx swings FORWARD, +rx back;  lower_leg +rx = knee bend
  vertical-up bones (hips/spine/chest/neck/head): +rx leans FORWARD
  foot: +rx = toe down;  left arm: -rz inward, ry>0 adduct;  LR() mirrors ry/rz automatically
"""
import math
import bpy
from mathutils import Euler, Vector
from config import DEFORM, FPS, L1, L2, DOCS_DIR

REGISTRY = {"player": [], "zombie": []}


# ------------------------------------------------------------------ pose algebra
def LR(bone, l, r=None):
    if r is None:
        r = (l[0], -l[1], -l[2])
    return {f"{bone}.L": l, f"{bone}.R": r}


def add(*poses):
    out = {}
    for p in poses:
        for k, v in p.items():
            o = out.get(k, (0.0, 0.0, 0.0))
            out[k] = (o[0] + v[0], o[1] + v[1], o[2] + v[2])
    return out


def over(base, *patches):
    out = dict(base)
    for p in patches:
        out.update(p)
    return out


# ------------------------------------------------------------------ legs (analytic 2-bone IK => grounded feet)
def leg_ik(f, h):
    """f = ankle forward of hip, h = hip height above ankle. Returns (upper_rx, lower_rx, foot_rx) degrees."""
    d = max(1e-4, min(math.hypot(f, h), (L1 + L2) * 0.999))
    cl = lambda x: max(-1.0, min(1.0, x))
    knee = math.pi - math.acos(cl((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2)))
    alpha = math.atan2(f, h) + math.acos(cl((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)))
    up, lo = -math.degrees(alpha), math.degrees(knee)
    return up, lo, -(up + lo)          # foot counter-rotates => stays flat on the ground


def _leg(side, f, h, extra_foot=0.0):
    up, lo, ft = leg_ik(f, h)
    return {f"upper_leg.{side}": (up, 0, 0), f"lower_leg.{side}": (lo, 0, 0), f"foot.{side}": (ft + extra_foot, 0, 0)}


def stand(dz=-0.02, fL=0.0, fR=0.0):
    pose = {"_loc": (0.0, 0.0, dz)}
    pose.update(_leg("L", fL, L1 + L2 + dz))
    pose.update(_leg("R", fR, L1 + L2 + dz))
    return pose


def gait(t, S, stance, lift, dz0, bob, bob_phase, Sr=None, lift_r=None):
    """Treadmill gait: stance foot slides back linearly (in-place), swing foot lifts. Speed = S/(stance*T)."""
    dz = dz0 + bob * math.cos(4 * math.pi * (t - bob_phase))
    pose = {"_loc": (0.0, 0.0, dz)}
    for side, u, s, lf in (("L", t % 1.0, S, lift), ("R", (t + 0.5) % 1.0, Sr or S, lift if lift_r is None else lift_r)):
        if u < stance:
            f, lh = s / 2 - s * (u / stance), 0.0
        else:
            v = (u - stance) / (1 - stance)
            f, lh = -s / 2 + s * v * v * (3 - 2 * v), lf * math.sin(math.pi * v)
        pose.update(_leg(side, f, L1 + L2 + dz - lh))
    return pose


def arms_swing(t, amp, elb, elb_amp):
    c = math.cos(2 * math.pi * t)
    return {"upper_arm.L": (amp * c, 0, 0), "upper_arm.R": (-amp * c, 0, 0),
            "forearm.L": (-(elb + elb_amp * max(0, -c)), 0, 0), "forearm.R": (-(elb + elb_amp * max(0, c)), 0, 0)}


def lean(a):
    return {"spine": (.4 * a, 0, 0), "chest": (.4 * a, 0, 0), "neck": (-.1 * a, 0, 0), "head": (-.3 * a, 0, 0)}


# ------------------------------------------------------------------ player poses
def p_idle(t=0.0):
    b = math.sin(2 * math.pi * t)
    return add(stand(-0.02), LR("upper_arm", (0, 0, 0)), LR("forearm", (-8, 0, 0)),
               {"chest": (1.5 * b, 0, 0), "spine": (.8 * b, 0, 0), "head": (-b, 0, 0), "_loc": (0, 0, .004 * b)})


def p_aim(t=0.0):
    b = math.sin(2 * math.pi * t)
    return add(stand(-0.03, .10, -.10), LR("upper_arm", (-80 + .8 * b, 0, -42)), LR("forearm", (-14, 0, 0)),
               {"spine": (2, 0, 0), "chest": (3 + .6 * b, 0, 0), "head": (-5, 0, 0)})


def p_walk(t):
    return add(gait(t, .56, .6, .07, -.05, .012, .3), arms_swing(t, 22, 12, 14), lean(4),
               {"chest": (0, 0, 5 * math.cos(2 * math.pi * t))})


def p_run(t):
    return add(gait(t, .80, .42, .18, -.15, .03, .2), arms_swing(t, 45, 80, 25), lean(14),
               {"chest": (0, 0, 8 * math.cos(2 * math.pi * t))})


def player_clips():
    N = lambda fn, n: [(i, fn(i / n)) for i in range(n + 1)]
    a, idle = p_aim(), p_idle()
    recoil = add(a, {"upper_arm.L": (-7, 0, 0), "upper_arm.R": (-7, 0, 0), "hand.R": (-12, 0, 0),
                     "hand.L": (-8, 0, 0), "chest": (-3, 0, 0), "head": (2, 0, 0), "_loc": (0, .015, 0)})
    low = over(a, LR("upper_arm", (-55, 0, -34)), LR("forearm", (-62, 0, 0)), {"chest": (8, 0, 0), "spine": (4, 0, 0), "head": (6, 0, 0)})
    mag = over(low, {"upper_arm.L": (-8, 0, -8), "forearm.L": (-28, 0, 0), "chest": (6, 0, 10), "head": (14, 0, 14)})
    ins = over(low, {"upper_arm.L": (-58, 0, -30), "forearm.L": (-84, 0, 0), "hand.L": (-8, 0, 0)})
    rack = over(ins, {"hand.L": (0, 0, 0), "forearm.L": (-78, 0, 0), "upper_arm.L": (-62, 0, -26)})
    mid = over(a, LR("upper_arm", (-68, 0, -38)), LR("forearm", (-40, 0, 0)))
    h1 = add(idle, {"chest": (-14, 0, 0), "spine": (-6, 0, 0), "head": (-18, 0, 0), "_loc": (0, .05, -.02),
                    "upper_arm.L": (10, 0, 0), "upper_arm.R": (10, 0, 0)})
    h2 = add(idle, {"chest": (-6, 0, 0), "head": (-8, 0, 0)})
    legs0 = {**LR("upper_leg", (0, 0, 0)), **LR("lower_leg", (3, 0, 0)), **LR("foot", (0, 0, 0))}
    stag = over(idle, stand(-.10, .05, -.05), {"chest": (-10, 0, 0), "spine": (-8, 0, 0), "head": (-16, 0, 0)},
                LR("upper_arm", (-10, 0, 22)), LR("forearm", (-25, 0, 0)))
    fall = over(idle, {"hips": (-50, 0, 0), "_loc": (0, 0, -.45), "chest": (-10, 0, 0), "head": (-20, 0, 0)},
                LR("upper_leg", (-20, 0, 0)), LR("lower_leg", (55, 0, 0)), LR("foot", (0, 0, 0)),
                LR("upper_arm", (-30, 0, 40)), LR("forearm", (-30, 0, 0)))
    lying = over(idle, {"hips": (-88, 0, 0), "_loc": (0, 0, -.82), "chest": (-4, 0, 0), "head": (-8, 0, 0)}, legs0,
                 LR("upper_arm", (0, 0, 6)), LR("forearm", (-5, 0, 0)))
    walk_v = .56 / (.6 * 27 / FPS)
    run_v = .80 / (.42 * 18 / FPS)
    return [
        dict(name="Idle", keys=N(p_idle, 60), loop=True, use="Standing still / no input"),
        dict(name="Walk", keys=N(p_walk, 27), loop=True, use="Moving at normal speed", note=f"in-place speed match ~{walk_v:.2f} m/s (timeScale = speed/{walk_v:.2f})"),
        dict(name="Run", keys=N(p_run, 18), loop=True, use="Sprinting", note=f"in-place speed match ~{run_v:.2f} m/s"),
        dict(name="Aim", keys=N(p_aim, 30), loop=True, use="Pistol raised, aim mode held"),
        dict(name="Shoot", keys=[(0, a), (2, recoil), (5, add(a, {"hand.R": (-4, 0, 0)})), (12, a)], loop=False, use="Fire (layer over Aim; ends back in Aim pose)"),
        dict(name="Reload", keys=[(0, a), (10, low), (22, mag), (36, ins), (46, rack), (54, mid), (60, a)], loop=False, use="Reload, 2.0 s (matches ~2 s game reload)"),
        dict(name="Hit", keys=[(0, idle), (3, h1), (8, h2), (15, idle)], loop=False, use="Damage flinch"),
        dict(name="Death", keys=[(0, idle), (8, stag), (20, fall), (38, lying), (50, lying)], loop=False, use="Death; clamp on last frame (lies on back)"),
    ]


# ------------------------------------------------------------------ zombie poses
def z_idle(t=0.0):
    b, c = math.sin(2 * math.pi * t), math.sin(4 * math.pi * t + 1.0)
    return add(stand(-.05, .04, -.06), LR("upper_arm", (-30 + 3 * b, 0, -6), (-24 - 3 * b, 0, 8)),
               LR("forearm", (-40, 0, 0), (-32 + 4 * c, 0, 0)),
               {"spine": (10 + 1.5 * b, 0, 3 * c), "chest": (8 + 1.5 * b, 0, 0), "neck": (6, 0, 6 * b),
                "head": (8 + 2 * c, 8, 10 * b), "_loc": (0, 0, .005 * b)})


def z_wander(t):
    w = 2 * math.pi * t
    return add(gait(t, .40, .62, .05, -.07, .008, .3, Sr=.32, lift_r=.03), arms_swing(t, 8, 40, 6),
               LR("upper_arm", (-30, 0, -6), (-24, 0, 8)), lean(14),
               {"head": (0, 6, 8 * math.sin(w) + 4 * math.sin(3 * w)), "chest": (0, 0, 6 * math.sin(w))})


def z_chase(t):
    return add(gait(t, .62, .5, .09, -.09, .015, .25), arms_swing(t, 10, 20, 10),
               LR("upper_arm", (-70, 0, -8)), lean(22), {"head": (-15, 0, 4 * math.sin(2 * math.pi * t))})


def zombie_clips():
    N = lambda fn, n: [(i, fn(i / n)) for i in range(n + 1)]
    base = z_idle()
    wind = over(base, LR("upper_arm", (-150, 0, -15)), LR("forearm", (-60, 0, 0)), stand(-.08, .05, -.10),
                {"chest": (-10, 0, 0), "spine": (-6, 0, 0), "head": (-14, 0, 0)})
    strike = over(base, LR("upper_arm", (-95, 0, -12)), LR("forearm", (-8, 0, 0)), stand(-.12, .30, -.18),
                  {"spine": (18, 0, 0), "chest": (22, 0, 0), "head": (-10, 0, 0)})
    h1 = add(base, {"chest": (-16, 0, 0), "spine": (-8, 0, 0), "head": (-22, 12, 0), "_loc": (0, .06, -.03),
                    "upper_arm.L": (14, 0, 10), "upper_arm.R": (14, 0, -10)})
    h2 = add(base, {"head": (-8, 6, 0), "chest": (-6, 0, 0)})
    legs0 = {**LR("upper_leg", (0, 0, 0)), **LR("lower_leg", (3, 0, 0)), **LR("foot", (0, 0, 0))}
    stag = over(base, stand(-.15, .06, -.08), {"chest": (24, 0, 0), "spine": (14, 0, 0), "head": (25, 0, 0)},
                LR("upper_arm", (-60, 0, -10)), LR("forearm", (-30, 0, 0)))
    fall = over(base, {"hips": (45, 0, 0), "_loc": (0, 0, -.42), "chest": (10, 0, 0), "head": (-5, 0, 0)},
                LR("upper_leg", (10, 0, 0)), LR("lower_leg", (50, 0, 0)), LR("foot", (0, 0, 0)),
                LR("upper_arm", (-70, 0, -10)), LR("forearm", (-20, 0, 0)))
    lying = over(base, {"hips": (86, 0, 0), "_loc": (0, 0, -.82), "chest": (4, 0, 0), "spine": (2, 0, 0), "head": (10, 0, 0)},
                 legs0, LR("upper_arm", (0, 0, 0)), LR("forearm", (-5, 0, 0)))
    w_v, c_v = .40 / (.62 * 48 / FPS), .62 / (.5 * 24 / FPS)
    return [
        dict(name="Idle", keys=N(z_idle, 90), loop=True, use="Standing / not alerted"),
        dict(name="Wander", keys=N(z_wander, 48), loop=True, use="Patrol / wander", note=f"in-place speed match ~{w_v:.2f} m/s (left stride longer: limp)"),
        dict(name="Chase", keys=N(z_chase, 24), loop=True, use="Pursuing the player", note=f"in-place speed match ~{c_v:.2f} m/s"),
        dict(name="Attack", keys=[(0, base), (8, wind), (13, strike), (19, strike), (30, base)], loop=False, use="Melee strike; apply damage at ~0.43 s (frame 13)"),
        dict(name="Hit", keys=[(0, base), (3, h1), (8, h2), (15, base)], loop=False, use="Damage flinch"),
        dict(name="Death", keys=[(0, base), (10, stag), (24, fall), (40, lying), (52, lying)], loop=False, use="Death; clamp on last frame (face down)"),
    ]


# ------------------------------------------------------------------ baking
class Poser:
    def __init__(self, arm):
        self.arm = arm
        self.rest = {b.name: b.matrix_local.to_3x3() for b in arm.data.bones}
        self.prev = {}

    def key(self, frame, pose):
        bad = set(pose) - set(DEFORM) - {"_loc"}
        if bad:
            raise ValueError(f"unknown bones in pose: {bad}")
        for n in DEFORM:
            rx, ry, rz = pose.get(n, (0, 0, 0))
            R = Euler((math.radians(rx), math.radians(ry), math.radians(rz)), "XYZ").to_matrix()
            q = (self.rest[n].inverted() @ R @ self.rest[n]).to_quaternion()
            p = self.prev.get(n)
            if p is not None and q.dot(p) < 0:
                q.negate()
            self.prev[n] = q.copy()
            pb = self.arm.pose.bones[n]
            pb.rotation_mode = "QUATERNION"
            pb.rotation_quaternion = q
            pb.keyframe_insert("rotation_quaternion", frame=frame, group=n)
        pb = self.arm.pose.bones["hips"]
        pb.location = self.rest["hips"].inverted() @ Vector(pose.get("_loc", (0, 0, 0)))
        pb.keyframe_insert("location", frame=frame, group="hips")


def animate(kind, arm):
    scene = bpy.context.scene
    scene.render.fps, scene.frame_start = FPS, 0
    prefix = f"{kind.upper()}_"
    for a in [a for a in bpy.data.actions if a.name.startswith(prefix)]:
        bpy.data.actions.remove(a)
    REGISTRY[kind] = []
    ad = arm.animation_data_create()
    for t in list(ad.nla_tracks):
        ad.nla_tracks.remove(t)
    prefs = bpy.context.preferences.edit
    old_interp = prefs.keyframe_new_interpolation_type
    for clip in (player_clips() if kind == "player" else zombie_clips()):
        name, keys = clip["name"], clip["keys"]
        prefs.keyframe_new_interpolation_type = "LINEAR" if clip["loop"] else "BEZIER"
        act = bpy.data.actions.new(prefix + name)
        act.use_fake_user = True
        ad.action = act
        poser = Poser(arm)
        for frame, pose in keys:
            poser.key(frame, pose)
        ad.action = None
        track = ad.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, 0, act)
        if getattr(strip, "action_slot", 1) is None and hasattr(act, "slots") and len(act.slots):
            strip.action_slot = act.slots[0]     # Blender 4.4+ slotted actions
        REGISTRY[kind].append(dict(name=name, frames=keys[-1][0], loop=clip["loop"], use=clip["use"], note=clip.get("note", "")))
    prefs.keyframe_new_interpolation_type = old_interp
    for pb in arm.pose.bones:          # leave the rig in rest pose
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
    return [c["name"] for c in REGISTRY[kind]]


def write_animation_reference(path):
    import os
    os.makedirs(os.path.dirname(path), exist_ok=True)
    L = ["# ANIMATION_REFERENCE - characters", "",
         f"{FPS} fps, in-place (no root motion; hips bob only). Clip names are exact. Loops have a duplicated end frame.", ""]
    for kind, clips in REGISTRY.items():
        if not clips:
            continue
        L += [f"## {kind}.glb", "", "| Clip | Duration | Loop | Gameplay use | Notes |", "|---|---|---|---|---|"]
        for c in clips:
            L.append(f"| `{c['name']}` | {c['frames'] / FPS:.2f} s | {'loop' if c['loop'] else 'one-shot'} | {c['use']} | {c['note']} |")
        L.append("")
    open(path, "w").write("\n".join(L))

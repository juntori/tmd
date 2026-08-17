/**
 * Head pose extraction from the facial transformation matrix.
 * Pure math (unit-tested for self-consistency). Axis SIGNS against a real face are a
 * Phase 1 [device] verification item — see the dev overlay's live yaw/pitch/roll readout.
 */
import type { HeadPose } from "../../core/types";

const RAD2DEG = 180 / Math.PI;

/**
 * Decomposes a 4×4 column-major transformation matrix (MediaPipe convention) into
 * yaw (Y axis), pitch (X axis), roll (Z axis) in degrees, composition order R = Ry · Rx · Rz.
 */
export function matrixToHeadPose(m: ArrayLike<number>): HeadPose {
  // Column-major: element (row i, col j) = m[j*4 + i]
  const r00 = m[0]!, r10 = m[1]!, r20 = m[2]!;
  const r11 = m[5]!;
  const r02 = m[8]!, r12 = m[9]!, r22 = m[10]!;

  // R = Ry(yaw) * Rx(pitch) * Rz(roll):
  //   r12 = -sin(pitch)... derive: Rx row affects (1,2): r12 = -sinP? Using standard matrices:
  //   Ry·Rx·Rz gives r12 = -sinP·? — decompose via: pitch = asin(-r12'), with elements below.
  // Elements of Ry(y)·Rx(p)·Rz(r):
  //   [ cy·cr + sy·sp·sr,  -cy·sr + sy·sp·cr,  sy·cp ]
  //   [ cp·sr,              cp·cr,             -sp    ]
  //   [ -sy·cr + cy·sp·sr,  sy·sr + cy·sp·cr,  cy·cp ]
  const pitch = Math.asin(Math.max(-1, Math.min(1, -r12)));
  let yaw: number;
  let roll: number;
  if (Math.abs(r12) < 0.9999) {
    yaw = Math.atan2(r02, r22);
    roll = Math.atan2(r10, r11);
  } else {
    // Gimbal lock: pitch ≈ ±90°, yaw/roll degenerate — pick yaw from remaining elements.
    yaw = Math.atan2(-r20, r00);
    roll = 0;
  }
  return { yawDeg: yaw * RAD2DEG, pitchDeg: pitch * RAD2DEG, rollDeg: roll * RAD2DEG };
}

/** Test helper: composes the same convention back into a column-major 4×4. Exported for tests. */
export function headPoseToMatrix(pose: HeadPose): number[] {
  const y = pose.yawDeg / RAD2DEG, p = pose.pitchDeg / RAD2DEG, r = pose.rollDeg / RAD2DEG;
  const cy = Math.cos(y), sy = Math.sin(y);
  const cp = Math.cos(p), sp = Math.sin(p);
  const cr = Math.cos(r), sr = Math.sin(r);
  // R = Ry·Rx·Rz, row-major rows:
  const R = [
    [cy * cr + sy * sp * sr, -cy * sr + sy * sp * cr, sy * cp],
    [cp * sr, cp * cr, -sp],
    [-sy * cr + cy * sp * sr, sy * sr + cy * sp * cr, cy * cp],
  ];
  // Emit column-major 4×4.
  const m = new Array<number>(16).fill(0);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[j * 4 + i] = R[i]![j]!;
  m[15] = 1;
  return m;
}

import type { Spot } from '@/entities/walker/model/walk';

/** 상자 안으로 들어온 자리를 가장 가까운 면 밖으로 옮깁니다. */
export const pushOffBox = (
  spot: Spot,
  { halfX, halfZ, x, z }: Spot & { halfX: number; halfZ: number },
  radius: number,
) => {
  const deltaX = spot.x - x;
  const deltaZ = spot.z - z;
  const overlapX = halfX + radius - Math.abs(deltaX);
  const overlapZ = halfZ + radius - Math.abs(deltaZ);
  if (overlapX <= 0 || overlapZ <= 0) return;
  if (overlapX < overlapZ) spot.x += overlapX * (Math.sign(deltaX) || 1);
  else spot.z += overlapZ * (Math.sign(deltaZ) || 1);
};

/** 원 안으로 들어온 자리를 둘레로 옮깁니다. */
export const pushOffCircle = (
  spot: Spot,
  { radius: size, x, z }: Spot & { radius: number },
  radius: number,
) => {
  const deltaX = spot.x - x;
  const deltaZ = spot.z - z;
  const reach = size + radius;
  const distance = Math.hypot(deltaX, deltaZ);
  if (distance >= reach) return;
  const scale = reach / Math.max(distance, 1e-6);
  spot.x = x + (distance > 0 ? deltaX * scale : reach);
  spot.z = z + deltaZ * scale;
};

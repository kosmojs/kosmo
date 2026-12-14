import type { DevAppFactory, DevSetup, DevSetupOptions } from "kosmojs/api";

export const devSetup = (
  factory: DevAppFactory,
  options?: DevSetupOptions,
): DevSetup => {
  return { ...options, factory };
};

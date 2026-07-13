import { describe, expect, it } from "vitest";
import type { RuntimeContent } from "../../content/content";
import type { WorldStore } from "../../world/chunks/WorldStore";
import { PlayerController } from "./PlayerController";

describe("PlayerController mouse look", () => {
  it("turns right when the mouse moves right", () => {
    const player = new PlayerController({} as WorldStore, {} as RuntimeContent); const initialYaw = player.yaw;
    player.updateLook(10, 0); expect(player.yaw).toBeGreaterThan(initialYaw);
  });
});

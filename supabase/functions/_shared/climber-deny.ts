import { authorizeRequest } from "./authorize.ts";
/** Compatibility name: callers now require positive verified staff/internal authorization. */
export const denyClimberRequest = authorizeRequest;

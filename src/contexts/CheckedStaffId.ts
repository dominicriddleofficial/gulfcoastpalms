import { createContext } from "react";

// Only descendants of a successfully checked session receive this id.
export const CheckedStaffId = createContext<string | null>(null);

import { queryDb } from "./supabase";

// Export the query helper directly to satisfy compile dependencies
export const supabaseAdmin = {
  from: () => {
    throw new Error("Supabase legacy client is deprecated. Please use queryDb directly.");
  }
};

export { queryDb };

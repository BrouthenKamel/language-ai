import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "./client";
import type { ParallelContrast, ParallelList } from "./types";

export interface ParallelParams {
  theme?: string;
  subtheme?: string;
  q?: string;
  contrast?: ParallelContrast;
  limit?: number;
  offset?: number;
}

/** Six-language rows for the Rosetta table (/parallel). */
export const useParallel = (p: ParallelParams) =>
  useQuery({
    queryKey: ["parallel", p] as const,
    queryFn: () => api.get<ParallelList>("/parallel", { ...p }),
    placeholderData: keepPreviousData,
  });

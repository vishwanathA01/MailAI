import { useMutation, useQuery } from "@tanstack/react-query";
import { aiService } from "../services/aiService.js";
import { toast } from "../store/notificationStore.js";
import { getErrorMessage } from "../services/api.js";

export const useAIStatus = () => useQuery({ queryKey: ["ai", "status"], queryFn: aiService.status, refetchInterval: 30000 });
export const useAgentRuns = (params) => useQuery({ queryKey: ["ai", "runs", params], queryFn: () => aiService.runs(params) });

/** Wraps an AI call with a consistent error toast. */
export function useAIMutation(fn, options = {}) {
  return useMutation({
    mutationFn: fn,
    onError: (err) => toast.error("AI request failed", getErrorMessage(err)),
    ...options,
  });
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "../store/notificationStore.js";
import { getErrorMessage } from "../services/api.js";

export const useResourceList = (key, api, params) =>
  useQuery({ queryKey: [key, "list", params], queryFn: () => api.list(params), placeholderData: (prev) => prev });

/** Mutation that invalidates every query under `keys` and shows toasts. */
export function useResourceMutation(keys, fn, { success, onSuccess } = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data, vars) => {
      [].concat(keys).forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      if (success) toast.success(typeof success === "function" ? success(data, vars) : success);
      onSuccess?.(data, vars);
    },
    onError: (err) => toast.error("Something went wrong", getErrorMessage(err)),
  });
}

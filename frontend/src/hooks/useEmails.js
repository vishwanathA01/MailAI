import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { emailService } from "../services/emailService.js";
import { toast } from "../store/notificationStore.js";
import { getErrorMessage } from "../services/api.js";

export const emailKeys = {
  all: ["emails"],
  list: (params) => ["emails", "list", params],
  detail: (id) => ["emails", "detail", id],
  thread: (id) => ["emails", "thread", id],
  counts: ["emails", "counts"],
};

export const useEmailList = (params) => useQuery({ queryKey: emailKeys.list(params), queryFn: () => emailService.list(params), placeholderData: (prev) => prev });
export const useEmail = (id) => useQuery({ queryKey: emailKeys.detail(id), queryFn: () => emailService.get(id), enabled: Boolean(id) });
export const useThread = (id) => useQuery({ queryKey: emailKeys.thread(id), queryFn: () => emailService.thread(id), enabled: Boolean(id) });
export const useEmailCounts = () => useQuery({ queryKey: emailKeys.counts, queryFn: emailService.counts, refetchInterval: 60000 });
export const useLabels = () => useQuery({ queryKey: ["emails", "labels"], queryFn: emailService.labels });

/** Generic email mutation that refreshes every email query on success. */
export function useEmailMutation(fn, { success, onSuccess } = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data, vars) => {
      qc.invalidateQueries({ queryKey: emailKeys.all });
      if (success) toast.success(typeof success === "function" ? success(data, vars) : success);
      onSuccess?.(data, vars);
    },
    onError: (err) => toast.error("Action failed", getErrorMessage(err)),
  });
}

export function useUpdateEmail() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) => emailService.update(id, body),
    onMutate: async ({ id, ...body }) => {
      qc.setQueryData(emailKeys.detail(id), (old) => (old ? { ...old, ...body } : old));
      qc.setQueriesData({ queryKey: ["emails", "list"] }, (old) =>
        old?.items ? { ...old, items: old.items.map((e) => (e._id === id ? { ...e, ...body } : e)) } : old
      );
    },
    onSettled: () => qc.invalidateQueries({ queryKey: emailKeys.all }),
    onError: (err) => toast.error("Update failed", getErrorMessage(err)),
  });
}

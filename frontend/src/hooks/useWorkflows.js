import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { workflowService } from "../services/workflowService.js";
import { toast } from "../store/notificationStore.js";
import { getErrorMessage } from "../services/api.js";

export const useWorkflows = () => useQuery({ queryKey: ["workflows"], queryFn: workflowService.list });
export const useWorkflowCatalog = () => useQuery({ queryKey: ["workflows", "catalog"], queryFn: workflowService.catalog, staleTime: Infinity });
export const useExecutions = (params) => useQuery({ queryKey: ["workflows", "executions", params], queryFn: () => workflowService.executions(params) });

export function useSaveWorkflow(onDone) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) => (id ? workflowService.update(id, body) : workflowService.create(body)),
    onSuccess: (wf) => {
      qc.invalidateQueries({ queryKey: ["workflows"] });
      toast.success("Workflow saved", wf.name);
      onDone?.(wf);
    },
    onError: (err) => toast.error("Could not save workflow", getErrorMessage(err)),
  });
}

export function useWorkflowAction(fn, successMessage) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["workflows"] });
      if (successMessage) toast.success(successMessage);
    },
    onError: (err) => toast.error("Workflow action failed", getErrorMessage(err)),
  });
}

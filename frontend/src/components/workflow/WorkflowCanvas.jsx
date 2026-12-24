import { useState } from "react";
import { Bot, FlaskConical, Save, Sparkles } from "lucide-react";
import Button from "../common/Button.jsx";
import Input, { Switch } from "../common/Input.jsx";
import Loader from "../common/Loader.jsx";
import TriggerSelector from "./TriggerSelector.jsx";
import ConditionBuilder from "./ConditionBuilder.jsx";
import ActionSelector from "./ActionSelector.jsx";
import { Connector } from "./WorkflowNode.jsx";
import { useWorkflowCatalog, useSaveWorkflow } from "../../hooks/useWorkflows.js";
import { aiService } from "../../services/aiService.js";
import { useAIMutation } from "../../hooks/useAI.js";
import { toast } from "../../store/notificationStore.js";

export const emptyWorkflow = () => ({
  name: "",
  description: "",
  isActive: false,
  trigger: { type: "email_received", config: {} },
  conditions: [],
  conditionLogic: "all",
  actions: [],
  requireApproval: true,
});

/** Visual trigger → conditions → actions builder with an AI "describe it" shortcut. */
export default function WorkflowCanvas({ initial, onSaved, onTest }) {
  const { data: catalog, isLoading } = useWorkflowCatalog();
  const [wf, setWf] = useState(() => ({ ...emptyWorkflow(), ...initial }));
  const [prompt, setPrompt] = useState("");
  const save = useSaveWorkflow(onSaved);
  const suggest = useAIMutation(() => aiService.suggestWorkflow(prompt), {
    onSuccess: (res) => {
      const s = res.workflow;
      setWf((cur) => ({ ...cur, name: cur.name || s.name, trigger: s.trigger, conditions: s.conditions || [], conditionLogic: s.condition_logic || "all", actions: s.actions }));
      toast.success("Workflow drafted", res.valid ? "Review the steps, then save." : res.errors?.[0]);
    },
  });

  if (isLoading || !catalog) return <Loader />;
  const noConditions = ["time", "lead_created"].includes(wf.trigger.type);
  const set = (patch) => setWf((cur) => ({ ...cur, ...patch }));
  const body = {
    name: wf.name,
    description: wf.description,
    isActive: wf.isActive,
    trigger: wf.trigger,
    conditions: noConditions ? [] : wf.conditions,
    conditionLogic: wf.conditionLogic,
    actions: wf.actions,
    requireApproval: wf.requireApproval,
  };

  return (
    <div className="stack" style={{ gap: 16 }}>
      {!wf._id && (
        <div className="ai-panel">
          <div className="ai-panel-title"><Sparkles size={16} /> Describe your automation</div>
          <div className="row">
            <input className="input" placeholder="e.g. When an urgent support email arrives, label it Escalation, draft a reply and follow up in 1 day" value={prompt} onChange={(e) => setPrompt(e.target.value)} onKeyDown={(e) => e.key === "Enter" && prompt.length > 4 && suggest.mutate()} />
            <Button variant="primary" icon={Bot} loading={suggest.isPending} disabled={prompt.trim().length < 5} onClick={() => suggest.mutate()}>Build it</Button>
          </div>
        </div>
      )}
      <div className="grid-2">
        <Input label="Workflow name" value={wf.name} onChange={(e) => set({ name: e.target.value })} placeholder="Capture sales leads" />
        <Input label="Description" value={wf.description} onChange={(e) => set({ description: e.target.value })} placeholder="Optional" />
      </div>
      <div className="wf-canvas">
        <TriggerSelector catalog={catalog} trigger={wf.trigger} onChange={(trigger) => set({ trigger })} />
        <Connector />
        <ConditionBuilder catalog={catalog} conditions={wf.conditions} logic={wf.conditionLogic} disabled={noConditions} onChange={(conditions) => set({ conditions })} onLogicChange={(conditionLogic) => set({ conditionLogic })} />
        <Connector />
        <ActionSelector catalog={catalog} actions={wf.actions} triggerType={wf.trigger.type} onChange={(actions) => set({ actions })} />
      </div>
      <div className="card card-body stack">
        <Switch label="Require approval for outbound email" description="Emails created by send/schedule actions wait in Drafts until someone approves them." checked={wf.requireApproval} onChange={(requireApproval) => set({ requireApproval })} />
        <Switch label="Active" description="Inactive workflows never run automatically (you can still test them)." checked={wf.isActive} onChange={(isActive) => set({ isActive })} />
      </div>
      <div className="row" style={{ justifyContent: "flex-end" }}>
        {wf._id && onTest && <Button icon={FlaskConical} onClick={() => onTest(wf)}>Test run</Button>}
        <Button variant="primary" icon={Save} loading={save.isPending} disabled={!wf.name.trim() || !wf.actions.length} onClick={() => save.mutate({ id: wf._id, ...body })}>
          Save workflow
        </Button>
      </div>
    </div>
  );
}

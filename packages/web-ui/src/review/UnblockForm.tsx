import { useState } from "react";
import { useDispatchStatus } from "../composer/PromptComposer.tsx";
import { StatusIndicators } from "../composer/StatusIndicators.tsx";
import { describeRefusal, findSecrets } from "../composer/secrets.ts";
import type { DispatchStatus, DispatchSummary } from "../composer/types.ts";
import type { UnblockResult } from "./types.ts";

export interface UnblockFormProps {
  canFollowUp: boolean;
  unblock(resolution: string, followUp: string): Promise<UnblockResult>;
  status(id: string): Promise<DispatchStatus>;
  pollMs?: number;
}

export function UnblockForm({ canFollowUp, unblock, status, pollMs }: UnblockFormProps) {
  const [resolution, setResolution] = useState("");
  const [nextPrompt, setFollowUp] = useState("");
  const followUp = canFollowUp ? nextPrompt : "";
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  const [done, setDone] = useState<string | undefined>(undefined);
  const [sent, setSent] = useState<DispatchSummary | undefined>(undefined);
  const shown = useDispatchStatus(sent, status, pollMs);

  const submit = async () => {
    if (!resolution.trim()) {
      setError("write the resolution the session should act on");
      return;
    }
    const [finding] = findSecrets(`${resolution}\n${followUp}`);
    if (finding !== undefined) {
      setError(describeRefusal(finding));
      return;
    }
    setWriting(true);
    setError(undefined);
    try {
      const result = await unblock(resolution, followUp);
      if (result.via === "dispatch") setSent(result.dispatch);
      else setDone(result.message);
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setWriting(false);
    }
  };

  const followUpState = shown.status?.followUp;
  return (
    <div className="bu-unblock">
      <label className="bu-field">
        <span>Resolution</span>
        <textarea
          className="bu-textarea"
          rows={3}
          value={resolution}
          onChange={(event) => setResolution(event.target.value)}
        />
      </label>
      {canFollowUp && (
        <label className="bu-field">
          <span>Next-step prompt (optional), sent once the unblock is acted on</span>
          <textarea
            className="bu-textarea"
            rows={3}
            value={followUp}
            disabled={writing || sent !== undefined || done !== undefined}
            onChange={(event) => setFollowUp(event.target.value)}
          />
        </label>
      )}
      <button
        type="button"
        className="bu-button"
        disabled={writing || sent !== undefined || done !== undefined}
        onClick={() => void submit()}
      >
        Unblock
      </button>
      {error !== undefined && (
        <p className="bu-read-error" role="alert">
          Not unblocked: {error}
        </p>
      )}
      {done !== undefined && (
        <p className="bu-dim" role="status">
          {done}
        </p>
      )}
      {sent !== undefined && shown.status === undefined && (
        <p className="bu-dim" role="status">
          Unblock dispatch {sent.id}: {sent.state}
        </p>
      )}
      {shown.status !== undefined && <StatusIndicators status={shown.status} />}
      {followUpState !== undefined && (
        <p className="bu-dim" data-follow-up={followUpState.state}>
          Next-step prompt:{" "}
          {followUpState.state === "pending"
            ? "waits for the unblock to be acted on"
            : followUpState.state === "sent"
              ? `sent as dispatch ${followUpState.prompt ?? ""}`
              : `not sent: ${followUpState.reason ?? "the unblock did not succeed"}`}
        </p>
      )}
    </div>
  );
}

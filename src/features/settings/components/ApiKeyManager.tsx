import React, { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Card } from "../../../components/ui/Card";
import { Modal } from "../../../components/ui/Modal";
import { useCopyToClipboard } from "../../../hooks/useCopyToClipboard";

export const ApiKeyManager = () => {
  const keys = useQuery(api.apiKeys.list);
  const generateKey = useMutation(api.apiKeys.generate);
  const revokeKey = useMutation(api.apiKeys.revoke);

  const [keyName, setKeyName] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [newKeyDetails, setNewKeyDetails] = useState<{ name: string; plaintextKey: string } | null>(null);

  const [isRevokeOpen, setIsRevokeOpen] = useState(false);
  const [revokeTargetId, setRevokeTargetId] = useState<string | null>(null);

  const { copied, copy } = useCopyToClipboard();

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyName.trim()) return;

    setIsGenerating(true);
    try {
      const result = await generateKey({ name: keyName.trim() });
      setNewKeyDetails(result);
      setKeyName("");
    } catch (e) {
      alert("Failed to generate API Key.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleConfirmRevoke = async () => {
    if (revokeTargetId) {
      await revokeKey({ id: revokeTargetId as any });
      setIsRevokeOpen(false);
      setRevokeTargetId(null);
    }
  };

  if (keys === undefined) {
    return (
      <div className="flex flex-col items-center justify-center p-6 gap-2">
        <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
        <span className="text-xs text-slate-400">Loading API keys...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Key generator form */}
        <Card className="lg:col-span-1 border-slate-800 bg-slate-900/40">
          <form onSubmit={handleGenerate} className="flex flex-col gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-100">Generate API Key</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Create a secret API key to programmatically shorten and manage links from your terminal.
              </p>
            </div>

            <Input
              label="Key Name"
              placeholder="e.g. CLI tool / Production script"
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              required
            />

            <Button type="submit" isLoading={isGenerating} className="w-full text-xs font-bold py-3">
              Generate New Key
            </Button>
          </form>
        </Card>

        {/* Key listing table */}
        <Card className="lg:col-span-2 border-slate-800 bg-slate-900/40 flex flex-col gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-100">Active API Keys</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              These keys grant full access to your Scissor links. Keep them secure.
            </p>
          </div>

          {keys.length === 0 ? (
            <div className="text-center py-8 bg-slate-950/20 rounded-xl border border-slate-800/40">
              <span className="text-xs text-slate-500">No active API keys found.</span>
            </div>
          ) : (
            <div className="border border-slate-800/80 rounded-xl overflow-hidden bg-slate-950/30">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-950/50 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                      <th className="py-3 px-4">Name</th>
                      <th className="py-3 px-4">Created</th>
                      <th className="py-3 px-4">Last Used</th>
                      <th className="py-3 px-4 text-right pr-6">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-300">
                    {keys.map((k) => (
                      <tr key={k._id} className="hover:bg-slate-900/30">
                        <td className="py-3 px-4 font-semibold text-slate-200">{k.name}</td>
                        <td className="py-3 px-4 text-slate-400">
                          {new Date(k.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-4 text-slate-400">
                          {k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleString() : "Never"}
                        </td>
                        <td className="py-3 px-4 text-right pr-6">
                          <button
                            onClick={() => {
                              setRevokeTargetId(k._id);
                              setIsRevokeOpen(true);
                            }}
                            className="text-rose-400 hover:text-rose-300 font-semibold cursor-pointer"
                          >
                            Revoke
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Modal: Display Plaintext Key (ONCE) */}
      {newKeyDetails && (
        <Modal
          isOpen={!!newKeyDetails}
          onClose={() => setNewKeyDetails(null)}
          title="API Key Generated Successfully"
        >
          <div className="flex flex-col gap-4 py-2">
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs rounded-xl font-medium">
              [!WARNING]
              Copy this key now! For security reasons, we cannot display it again. If you lose this key, you will have to generate a new one.
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-slate-400">API Key</span>
              <div className="flex items-center gap-2 bg-slate-950/80 border border-slate-800 rounded-xl p-3">
                <span className="text-xs font-mono text-indigo-300 select-all truncate flex-1">
                  {newKeyDetails.plaintextKey}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => copy(newKeyDetails.plaintextKey)}
                  className="text-xs shrink-0"
                >
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
            </div>

            <div className="flex justify-end mt-2">
              <Button onClick={() => setNewKeyDetails(null)}>Done</Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: Confirm Revoke */}
      {isRevokeOpen && (
        <Modal
          isOpen={isRevokeOpen}
          onClose={() => {
            setIsRevokeOpen(false);
            setRevokeTargetId(null);
          }}
          title="Revoke API Key"
        >
          <div className="flex flex-col gap-5 py-2">
            <p className="text-sm text-slate-300">
              Are you sure you want to revoke this API key? Any applications or CLI scripts using this key will immediately lose access to the Scissor API. This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" onClick={() => setIsRevokeOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleConfirmRevoke}>
                Revoke Key
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

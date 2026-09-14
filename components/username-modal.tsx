"use client";

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function UsernameModal({ required }: { required: boolean }) {
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(required);

  async function save() {
    setSaving(true);
    setError("");
    const response = await fetch("/api/profile/username", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username })
    });
    setSaving(false);
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      setError(body?.message ?? "Could not save username.");
      return;
    }
    setOpen(false);
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => setOpen(required ? true : next)}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/70" />
        <Dialog.Content className="fixed left-1/2 top-1/2 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg border bg-card p-6 shadow-contest">
          <Dialog.Title className="text-xl font-semibold">
            Choose your username
          </Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-muted-foreground">
            This is the only public identity shown on leaderboards.
          </Dialog.Description>
          <div className="mt-5 space-y-3">
            <Input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="rahul_dev"
              autoFocus
            />
            {error ? <p className="text-sm text-red-300">{error}</p> : null}
            <Button className="w-full" onClick={save} disabled={saving}>
              {saving ? "Saving..." : "Save username"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

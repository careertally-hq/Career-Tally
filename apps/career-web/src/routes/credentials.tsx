import { createFileRoute } from "@tanstack/react-router";
import { Award, GraduationCap, Plus, BookOpenCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader, Pill, type Tone } from "@/components/telemetry";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { pageHead } from "@/lib/career/head";
import { fmtDate } from "@/lib/career/logic";
import { useCareer } from "@/lib/career/store";
import { CREDENTIAL_TYPES, VERIFICATION, type CredentialType, type Verification } from "@/lib/career/types";

export const Route = createFileRoute("/credentials")({
  head: () =>
    pageHead(
      "Credentials",
      "A structured vault of certifications, diplomas and continuing education with verification status.",
    ),
  component: Credentials,
});

const STATUS_TONE: Record<Verification, Tone> = { Verified: "success", Pending: "warning", Expired: "danger" };
const TYPE_ICON: Record<CredentialType, typeof Award> = {
  Certification: Award,
  Diploma: GraduationCap,
  "Continuing Education": BookOpenCheck,
};

function Credentials() {
  const credentials = useCareer((s) => s.credentials);
  const totalHours = credentials.reduce((n, c) => n + c.hours, 0);

  return (
    <div>
      <PageHeader
        eyebrow="Documents / Credentials"
        title="Credentials"
        description="Credentials that resumes and LinkedIn drafts may cite. Only verified entries are printed on a resume."
        actions={<AddCredential />}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Pill tone="primary">{credentials.length} credentials</Pill>
        <Pill tone="success">{credentials.filter((c) => c.status === "Verified").length} verified</Pill>
        <Pill>{totalHours} contact hours / PDUs</Pill>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {credentials.map((c) => {
          const Icon = TYPE_ICON[c.type];
          return (
            <article key={c.id} className="rounded-lg border bg-card shadow-sm p-4">
              <div className="flex items-start justify-between gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-muted">
                  <Icon className="size-4 text-primary" />
                </span>
                <Pill tone={STATUS_TONE[c.status]}>{c.status}</Pill>
              </div>
              <h2 className="mt-3 text-sm font-semibold leading-snug">{c.title}</h2>
              <p className="text-sm text-muted-foreground">{c.issuer}</p>
              <dl className="mt-4 grid grid-cols-2 gap-3 border-t pt-3">
                <div>
                  <dt className="telemetry-label">Type</dt>
                  <dd className="mt-0.5 text-xs">{c.type}</dd>
                </div>
                <div>
                  <dt className="telemetry-label">Code</dt>
                  <dd className="mt-0.5 font-mono text-xs">{c.code || "—"}</dd>
                </div>
                <div>
                  <dt className="telemetry-label">Completed</dt>
                  <dd className="mt-0.5 font-mono text-xs">{fmtDate(c.completed)}</dd>
                </div>
                <div>
                  <dt className="telemetry-label">Hours / PDUs</dt>
                  <dd className="mt-0.5 font-mono text-xs">{c.hours > 0 ? c.hours : "—"}</dd>
                </div>
              </dl>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function AddCredential() {
  const addCredential = useCareer((s) => s.addCredential);
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<CredentialType>("Certification");
  const [status, setStatus] = useState<Verification>("Pending");
  const [title, setTitle] = useState("");
  const [issuer, setIssuer] = useState("");
  const [code, setCode] = useState("");
  const [completed, setCompleted] = useState("");
  const [hours, setHours] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !issuer.trim() || !completed) return setError("Title, Issuing Organization and Completion Date are required.");
    addCredential({ type, status, title: title.trim(), issuer: issuer.trim(), code: code.trim(), completed, hours: Number(hours) || 0 });
    toast.success("Credential added to the vault");
    setOpen(false);
    setTitle("");
    setIssuer("");
    setCode("");
    setCompleted("");
    setHours("");
    setError(null);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="size-4" /> Add Credential
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Credential</DialogTitle>
          <DialogDescription>Record a certification, diploma or continuing education course.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="c-title">Title</Label>
            <Input id="c-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="c-issuer">Issuing Organization</Label>
            <Input id="c-issuer" value={issuer} onChange={(e) => setIssuer(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-type">Type</Label>
            <Select value={type} onValueChange={(v) => setType(v as CredentialType)}>
              <SelectTrigger id="c-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CREDENTIAL_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-code">Course/Certificate Code</Label>
            <Input id="c-code" value={code} onChange={(e) => setCode(e.target.value)} className="font-mono" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-date">Completion Date</Label>
            <Input id="c-date" type="date" value={completed} onChange={(e) => setCompleted(e.target.value)} className="font-mono" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-hours">Contact Hours/PDUs</Label>
            <Input id="c-hours" inputMode="numeric" value={hours} onChange={(e) => setHours(e.target.value.replace(/\D/g, ""))} className="font-mono" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="c-status">Verification Status</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as Verification)}>
              <SelectTrigger id="c-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VERIFICATION.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {error ? (
            <p role="alert" className="text-sm text-destructive sm:col-span-2">
              {error}
            </p>
          ) : null}
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save credential</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}



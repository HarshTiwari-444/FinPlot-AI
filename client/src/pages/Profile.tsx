import { useRef, useState } from "react";
import { Camera, Trash2, Check, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatDate, initials } from "../lib/utils";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Badge } from "../components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "../components/ui/avatar";
import { PageTransition } from "../components/shared/PageTransition";

const MAX_AVATAR_BYTES = 300 * 1024; // keep data URLs comfortably under the API limit

export default function Profile() {
  const { user, setUser } = useAuth();
  const { success, error: toastError } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(user?.name ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatarUrl ?? null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const dirty = name.trim() !== user.name || (avatarUrl ?? null) !== (user.avatarUrl ?? null);

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toastError("Unsupported file", "Please choose an image.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toastError("Image too large", "Please pick an image under 300 KB (or paste a URL).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setAvatarUrl(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => toastError("Couldn't read file", "Please try another image.");
    reader.readAsDataURL(file);
  }

  async function handleSave() {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setNameError("Name must be at least 2 characters.");
      return;
    }
    setNameError(null);
    setSaving(true);
    try {
      const updated = await api.account.updateProfile({ name: trimmed, avatarUrl });
      setUser(updated);
      success("Profile updated");
    } catch (err) {
      toastError("Save failed", err instanceof ApiError ? err.message : "Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function handleReset() {
    setName(user!.name);
    setAvatarUrl(user!.avatarUrl ?? null);
    setNameError(null);
  }

  return (
    <PageTransition>
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Profile</h1>
          <p className="text-sm text-muted-foreground">Manage how you appear in FinPilot.</p>
        </div>

        <Card className="p-6">
          {/* Avatar */}
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
            <Avatar className="h-20 w-20 ring-2 ring-border">
              {avatarUrl && <AvatarImage src={avatarUrl} alt={name} />}
              <AvatarFallback className="text-xl">{initials(name || user.name)}</AvatarFallback>
            </Avatar>
            <div className="flex flex-col items-center gap-2 sm:items-start">
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                  <Camera className="h-4 w-4" /> Change photo
                </Button>
                {avatarUrl && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setAvatarUrl(null)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" /> Remove
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">PNG or JPG, up to 300 KB.</p>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={onPickFile}
              />
            </div>
          </div>

          <div className="my-6 h-px bg-border/60" />

          {/* Fields */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="name">Full name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                invalid={!!nameError}
                maxLength={80}
              />
              {nameError && <p className="text-xs text-destructive">{nameError}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="email" value={user.email} disabled className="pl-9" />
              </div>
              <p className="text-xs text-muted-foreground">
                Your email is your sign-in identity and can't be changed here.
              </p>
            </div>

            {/* Meta */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Badge variant="outline">
                <ShieldCheck className="h-3 w-3" /> Member since {formatDate(user.createdAt)}
              </Badge>
              {user.isDemo && (
                <Badge variant="info">
                  <Sparkles className="h-3 w-3" /> Demo account
                </Badge>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="ghost" onClick={handleReset} disabled={!dirty || saving}>
              Reset
            </Button>
            <Button variant="gradient" onClick={handleSave} loading={saving} disabled={!dirty}>
              <Check className="h-4 w-4" /> Save changes
            </Button>
          </div>
        </Card>
      </div>
    </PageTransition>
  );
}

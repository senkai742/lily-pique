import PushSettings from "./PushSettings";
import { createClient } from "@/utils/supabase/server";
import Staff from "./Staff";
import { redirect } from "next/navigation";
import { updateProfile, updatePassword } from "./actions";
import { SettingsForm } from "./SettingsForm";
import Link from "next/link";
import { User, Lock, Users, Bell } from "lucide-react";

const sections = [
  { id: "admins", label: "Admins", icon: Users },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "profile", label: "Profile", icon: User },
  { id: "password", label: "Password", icon: Lock },
];

function SectionCard({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description: string;
  icon: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white shadow-sm overflow-hidden">
      <div className="border-b border-zinc-100 px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600">
            <Icon size={18} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-zinc-900">{title}</h2>
            <p className="text-sm text-zinc-500">{description}</p>
          </div>
        </div>
      </div>
      <div className="p-6">{children}</div>
    </div>
  );
}

function FormField({
  label,
  id,
  name,
  type = "text",
  placeholder,
  defaultValue,
}: {
  label: string;
  id: string;
  name: string;
  type?: string;
  placeholder?: string;
  defaultValue?: string;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-medium text-zinc-700">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        placeholder={placeholder}
        defaultValue={defaultValue}
        className="w-full rounded-xl border border-zinc-300 px-4 py-2.5 text-sm outline-none transition-all focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900"
      />
    </div>
  );
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ staff?: string; section?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const displayName = user?.user_metadata?.display_name ?? "";
  const email = user?.email ?? "";

  if (!user || !(await supabase.rpc("is_admin")).data) redirect("/admin");
  const { staff, section } = await searchParams;
  const active = staff || !sections.some((item) => item.id === section) ? "admins" : section;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:p-8">
      <h1 className="mb-5 text-3xl font-bold tracking-tight text-zinc-900">Settings</h1>
      <nav
        aria-label="Settings"
        className="mb-6 grid grid-cols-2 gap-1 rounded-2xl bg-zinc-100 p-1 sm:grid-cols-4"
      >
        {sections.map(({ id, label, icon: Icon }) => (
          <Link
            key={id}
            href={`/admin/dashboard/settings?section=${id}`}
            scroll={false}
            aria-current={active === id ? "page" : undefined}
            className={`flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-medium transition-colors ${active === id ? "bg-white text-zinc-950 shadow-sm ring-1 ring-zinc-200" : "text-zinc-600 hover:bg-white/60"}`}
          >
            <Icon size={16} aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
      <div>
        {active === "notifications" && (
          <PushSettings
            publicKey={process.env.VAPID_PRIVATE_KEY ? (process.env.VAPID_PUBLIC_KEY ?? "") : ""}
          />
        )}
        {active === "admins" && <Staff userId={user.id} result={staff} />}
        {active === "profile" && (
          <SectionCard title="Profile" description="Update your display name." icon={User}>
            <SettingsForm action={updateProfile} submitLabel="Save Profile">
              <FormField
                label="Display Name"
                id="display_name"
                name="display_name"
                placeholder="e.g. Store Admin"
                defaultValue={displayName}
              />
              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-700">Email Address</label>
                <input
                  type="email"
                  value={email}
                  disabled
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2.5 text-sm text-zinc-400 cursor-not-allowed"
                />
                <p className="text-xs text-zinc-400">Email address cannot be changed here.</p>
              </div>
            </SettingsForm>
          </SectionCard>
        )}

        {active === "password" && (
          <SectionCard
            title="Change Password"
            description="Choose a strong password for your account."
            icon={Lock}
          >
            <SettingsForm action={updatePassword} submitLabel="Update Password">
              <FormField
                label="New Password"
                id="new_password"
                name="new_password"
                type="password"
                placeholder="Minimum 6 characters"
              />
              <FormField
                label="Confirm New Password"
                id="confirm_password"
                name="confirm_password"
                type="password"
                placeholder="Re-enter your new password"
              />
            </SettingsForm>
          </SectionCard>
        )}
      </div>
    </div>
  );
}

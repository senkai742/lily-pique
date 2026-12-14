import PushSettings from "./PushSettings";
import { createClient } from "@/utils/supabase/server";
import Staff from "./Staff";
import { redirect } from "next/navigation";
import { updateProfile, updatePassword } from "./actions";
import { SettingsForm } from "./SettingsForm";
import { User, Lock } from "lucide-react";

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

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ staff?: string }> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const displayName = user?.user_metadata?.display_name ?? "";
  const email = user?.email ?? "";

  if (!user || !(await supabase.rpc("is_admin")).data) redirect("/admin");
  const { staff } = await searchParams;

  return (
    <div className="p-6 md:p-8 max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Settings</h1>
        <p className="mt-1 text-sm text-zinc-500">Manage your admin account.</p>
      </div>

      <div className="space-y-8">
        <PushSettings publicKey={process.env.VAPID_PRIVATE_KEY ? (process.env.VAPID_PUBLIC_KEY ?? "") : ""} />
        <Staff userId={user.id} result={staff} />
        {/* Profile Section */}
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

        {/* Password Section */}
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
      </div>
    </div>
  );
}

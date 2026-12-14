'use server'

import { cookies } from "next/headers";
import {disconnectDevice} from "@/lib/push-device";
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'

export async function login(prevState: { error: string } | null, formData: FormData) {
  const supabase = await createClient()

  const { error } = await supabase.auth.signInWithPassword({
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  })

  if (error) {
    return { error: error.message }
  }

  const { data: isAdmin } = await supabase.rpc('is_admin')
  if (!isAdmin) return { error: 'This account does not have admin access.' }

  const jar=await cookies()
  const open=jar.get("lp-open-alert")?.value
  if(open && /^[a-f0-9-]{36}$/i.test(open)){
    jar.set("lp-open-alert","",{path:"/admin",maxAge:0})
    redirect("/admin/dashboard/notifications?open="+open)
  }
  redirect('/admin/dashboard')
}

export async function logout() {
  const supabase = await createClient()
  await disconnectDevice();
  await supabase.auth.signOut({scope:"local"})
  redirect('/admin')
}

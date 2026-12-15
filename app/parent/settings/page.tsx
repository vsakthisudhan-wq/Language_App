import {
  ChangePasswordForm,
  ChangePinForm,
  ChildProfileForm,
  DeleteEverythingForm,
  ResetHistoryForm,
  SignOutOthersForm,
} from "@/components/SettingsForms";
import { BackLink, Card, PageTitle, btn } from "@/components/ui";
import { otherSessionCount } from "@/lib/auth/accounts";
import { requireParent } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import { TIME_ZONES } from "@/lib/family-data";

export default async function SettingsPage() {
  const session = await requireParent();
  const others = await otherSessionCount(getDb(), session.parentId, session.sessionId);
  const name = session.childName;

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <BackLink href="/parent">Parent dashboard</BackLink>
      <PageTitle sub="Only you can see this page.">Settings</PageTitle>

      <div className="space-y-5">
        <Card>
          <h2 className="mb-3 text-lg font-bold">Your child</h2>
          <ChildProfileForm name={name} timeZone={session.timeZone} zones={TIME_ZONES} />
        </Card>

        <Card>
          <h2 className="mb-1 text-lg font-bold">Parent PIN</h2>
          <p className="mb-3 text-sm text-slate-600">The PIN that leaves child mode.</p>
          <ChangePinForm />
        </Card>

        <Card>
          <h2 className="mb-1 text-lg font-bold">Password</h2>
          <p className="mb-3 text-sm text-slate-600">
            Changing it signs out every other device, including the one {name} learns on. Log in there again
            afterwards.
          </p>
          <ChangePasswordForm />
        </Card>

        <Card>
          <h2 className="mb-1 text-lg font-bold">Signed-in devices</h2>
          <p className="mb-3 text-sm text-slate-600">
            Signing out other devices includes the one {name} learns on; log in there again afterwards.
          </p>
          <SignOutOthersForm others={others} />
        </Card>

        <Card>
          <h2 id="data" className="mb-1 text-lg font-bold">
            Download your data
          </h2>
          <p className="mb-3 text-sm text-slate-600">
            Everything the app stores about {name} and you. Your password and PIN are not included.
          </p>
          <div className="flex flex-wrap gap-2">
            <a href="/parent/export?format=json" download className={btn.secondary}>
              All data (JSON)
            </a>
            <a href="/parent/export?format=csv" download className={btn.secondary}>
              All answers (CSV for Excel)
            </a>
          </div>
        </Card>

        <Card className="ring-2 ring-rose-100">
          <h2 className="mb-1 text-lg font-bold text-rose-800">Clear learning history</h2>
          <p className="mb-3 text-sm text-slate-700">
            Removes all of {name}&apos;s answers, progress, favourites and weekly tests. The account, {name}&apos;s
            name and the settings stay. This can&apos;t be undone, so download your data first if you want a copy.
          </p>
          <ResetHistoryForm />
        </Card>

        <Card className="ring-2 ring-rose-200">
          <h2 className="mb-1 text-lg font-bold text-rose-800">Delete everything</h2>
          <p className="mb-3 text-sm text-slate-700">
            Removes your account, {name}&apos;s profile and every answer, and signs out every device. The app goes
            back to first-time setup. This can&apos;t be undone.
          </p>
          <DeleteEverythingForm />
        </Card>
      </div>
    </main>
  );
}

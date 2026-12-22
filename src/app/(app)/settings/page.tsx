import { Download } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { PasswordForm } from "@/components/settings/password-form";

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <div className="space-y-12">
        <Card>
          <CardHeader>
            <CardTitle>Download your data</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-ink-soft">Every transaction as a CSV file, to keep a copy or open in a spreadsheet.</p>
            <a href="/api/export" className={buttonClass("outline")}>
              <Download className="h-4 w-4" /> Download CSV
            </a>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Password</CardTitle>
          </CardHeader>
          <CardContent>
            <PasswordForm />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

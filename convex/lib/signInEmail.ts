/** The sign-in email: a code to type, and a link that types it for you. */

export type SignInEmail = { subject: string; text: string; html: string };

/**
 * The code sits in the link's hash, which browsers never send to a server, so
 * it stays out of logs and analytics.
 */
export function signInLink(siteUrl: string, code: string): string {
  return `${siteUrl.replace(/\/+$/, "")}/signin#code=${code}`;
}

export function signInEmail(siteUrl: string, code: string): SignInEmail {
  const link = signInLink(siteUrl, code);
  const ignore = "Didn't ask for this? You can ignore it. Nobody can sign in without the code.";
  return {
    // Code first: it shows in the notification, so most people never open the email.
    subject: `${code} is your HT Part Picker code`,
    text: `Your sign-in code is ${code}\n\nType it on the page where you asked for it, or open this link in the same browser:\n${link}\n\nIt works for 10 minutes.\n\n${ignore}\n`,
    html: `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>Your sign-in code</title></head>
<body style="margin:0;padding:0;background:#f4f6fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fa"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px"><tr><td style="padding:32px">
<p style="margin:0;font-size:15px;line-height:22px;font-weight:600">HT Part Picker</p>
<h1 style="margin:24px 0 0;font-size:20px;line-height:28px;font-weight:600">Your sign-in code</h1>
<p style="margin:12px 0 0;font-size:36px;line-height:44px;font-weight:600;letter-spacing:6px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace">${code}</p>
<p style="margin:12px 0 0;font-size:14px;line-height:22px;color:#475569">Type it on the page where you asked for it. It works for 10 minutes.</p>
<p style="margin:24px 0 0"><a href="${link}" style="display:inline-block;background:#4f46e5;color:#ffffff;font-size:14px;line-height:20px;font-weight:600;text-decoration:none;padding:10px 16px;border-radius:8px">Sign in to HT Part Picker</a></p>
<p style="margin:28px 0 0;padding-top:20px;border-top:1px solid #e2e8f0;font-size:13px;line-height:20px;color:#64748b">${ignore}</p>
</td></tr></table>
</td></tr></table>
</body>
</html>`,
  };
}

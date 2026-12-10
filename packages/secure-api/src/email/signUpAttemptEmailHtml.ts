const signUpAttemptEmailHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Sign-up attempt</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0a0a0a; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
<table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color: #0a0a0a;">
<tr>
<td style="padding: 48px 20px;">
<table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 400px; margin: 0 auto;">
<tr>
<td style="text-align: center; padding-bottom: 40px;">
<span style="font-size: 20px; font-weight: 600; color: #ffffff; letter-spacing: -0.5px;">Tessera</span>
</td>
</tr>
<tr>
<td style="text-align: center;">
<p style="margin: 0 0 16px 0; font-size: 15px; color: #ffffff; line-height: 1.6;">Someone just tried to create a Tessera account with this email address, but you already have one.</p>
<p style="margin: 0 0 32px 0; font-size: 14px; color: #a1a1aa; line-height: 1.6;">If it was you, sign in instead.</p>
<div style="height: 1px; background-color: #27272a; margin: 0 0 24px 0;"></div>
<p style="margin: 0; font-size: 12px; color: #52525b; line-height: 1.6;">If it wasn't you, you don't need to do anything. No account was created and nothing changed.</p>
</td>
</tr>
</table>
</td>
</tr>
</table>
</body>
</html>`;

export { signUpAttemptEmailHtml };

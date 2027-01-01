// No messages are sent unless the operator opts in and supplies one private test mailbox.
const e = process.env;
const from = (e.EMAIL_FROM || e.SIGNUP_FROM || '').trim();
const sender =
  /^(?:[^<>@,;\r\n]+ <[^<>@,;\s]+@[^<>@,;\s]+\.[^<>@,;\s]+>|[^<>@,;\s]+@[^<>@,;\s]+\.[^<>@,;\s]+)$/.test(
    from,
  ) && !/@resend\.dev\b/i.test(from);
const ready = Boolean(sender && e.RESEND_API_KEY?.trim() && !e.SMTP_HOST);
console.log({
  keyPresent: Boolean(e.RESEND_API_KEY?.trim()),
  senderConfigured: sender,
  smtpTakesPrecedence: Boolean(e.SMTP_HOST),
  ready,
});
if (process.argv.includes('--send-one')) {
  const to = e.CARZBOT_TEST_RECIPIENT?.trim();
  const run = e.CARZBOT_TEST_RUN;
  if (!ready || !/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(to ?? '') || !/^[a-z0-9-]{8,60}$/i.test(run ?? '')) {
    console.error(
      'Require a configured sender, no SMTP override, one approved CARZBOT_TEST_RECIPIENT and a unique CARZBOT_TEST_RUN.',
    );
    process.exitCode = 1;
  } else {
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
        headers: {
          Authorization: 'Bearer ' + e.RESEND_API_KEY.trim(),
          'Content-Type': 'application/json',
          'Idempotency-Key': 'carzbot-review/' + run,
        },
        body: JSON.stringify({
          from,
          to: [to],
          subject: 'CarzBot staging delivery check',
          text: 'This is the requested CarzBot email delivery test. No action is required.',
        }),
      });
      const result = await r.json();
      console.log(
        'Resend',
        r.status,
        r.ok && result.id
          ? 'accepted, verify inbox'
          : /^[a-z_]{1,40}$/.test(result.name)
            ? result.name
            : 'unconfirmed',
      );
      if (!r.ok || !result.id) process.exitCode = 1;
    } catch {
      console.error('Delivery status unknown. Reuse the same run identifier before retrying.');
      process.exitCode = 1;
    }
  }
} else console.log('Dry run. No message sent.');

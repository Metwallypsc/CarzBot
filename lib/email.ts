import net from "node:net";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
};

function localMail(){
 const host=process.env.SMTP_HOST;
 return host&&['127.0.0.1','localhost','::1'].includes(host)?host:null;
}

export function emailTransportConfigured(): boolean {
  return Boolean(
    process.env.AUTH_URL &&
      (localMail() ||
        (!process.env.SMTP_HOST && process.env.RESEND_API_KEY && process.env.SIGNUP_FROM)),
  );
}

export async function sendLocalEmail(message: EmailMessage): Promise<boolean> {
  if([message.subject,message.to,process.env.SMTP_FROM??''].some(v=>/[\r\n]/.test(v)))return false;
  const smtpHost=localMail();
  if(process.env.SMTP_HOST&&!smtpHost)return false;
  if (smtpHost) {
    try {
      return await sendSmtpMessage(smtpHost, message);
    } catch {
      return false;
    }
  }

  const key = process.env.RESEND_API_KEY;
  const from = process.env.SIGNUP_FROM;
  if (!key || !from) return false;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
      }),
      signal: AbortSignal.timeout(10000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function sendSmtpMessage(host: string, message: EmailMessage): Promise<boolean> {
  const port = Number(process.env.SMTP_PORT || "1025");
  const fromMatch = (process.env.SMTP_FROM || "no-reply@localhost").match(/<([^>]+)>/);
  const fromAddress = fromMatch?.[1] || "no-reply@localhost";

  return await new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    let buffer = "";
    let stage = "greeting";
    let settled = false;

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      socket.end();
      resolve(ok);
    };

    const send = (command: string) => socket.write(`${command}\r\n`);

    socket.setEncoding("utf8");
    socket.setTimeout(10000, () => finish(false));
    socket.on("error", () => finish(false));
    socket.on("close", () => {
      if (!settled) finish(false);
    });
    socket.on("data", (chunk) => {
      buffer += chunk;
      const complete = buffer.split(/\r?\n/).find((line) => /^\d{3} /.test(line));
      if (!complete) return;
      buffer = "";
      const code = Number(complete.slice(0, 3));

      if (stage === "greeting" && code === 220) {
        stage = "ehlo";
        send("EHLO localhost");
      } else if (stage === "ehlo" && code >= 250 && code < 300) {
        stage = "mail";
        send(`MAIL FROM:<${fromAddress}>`);
      } else if (stage === "mail" && code >= 250 && code < 300) {
        stage = "recipient";
        send(`RCPT TO:<${message.to}>`);
      } else if (stage === "recipient" && code >= 250 && code < 300) {
        stage = "data";
        send("DATA");
      } else if (stage === "data" && code === 354) {
        stage = "message";
        const safeText = message.text.replace(/\r?\n/g, "\r\n").replace(/^\./gm,"..");
        socket.write(
          `From: ${process.env.SMTP_FROM || "CarzBot <no-reply@localhost>"}\r\n` +
          `To: ${message.to}\r\n` +
          `Subject: ${message.subject}\r\n` +
          "Content-Type: text/plain; charset=utf-8\r\n\r\n" +
          `${safeText}\r\n.\r\n`,
        );
      } else if (stage === "message" && code >= 250 && code < 300) {
        finish(true);
      } else {
        finish(false);
      }
    });
  });
}
